import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "@/db";
import { organizationMembers, organizations, sessions, users, type OrgRole } from "@/db/schema";
import { AppError } from "./api-response";

const SESSION_COOKIE = "leadpilot_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PLACEHOLDER_SECRET = "replace-with-a-secure-random-32-char-secret";

const globalForAuth = globalThis as unknown as {
  __leadpilotDevAuthSecret?: string;
};

export function getAuthSecret(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";

  if (configured && configured.length >= 32 && configured !== PLACEHOLDER_SECRET) {
    return new TextEncoder().encode(configured);
  }

  if (process.env.NODE_ENV === "production" && !isBuild) {
    throw new Error(
      "FATAL: AUTH_SECRET must be set to a cryptographically random string of at least 32 characters in production."
    );
  }

  if (!globalForAuth.__leadpilotDevAuthSecret) {
    globalForAuth.__leadpilotDevAuthSecret = crypto.randomBytes(32).toString("hex");
  }
  return new TextEncoder().encode(globalForAuth.__leadpilotDevAuthSecret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export interface SessionPayload {
  sessionId: string;
  userId: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ sid: payload.sessionId, uid: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (typeof payload.sid === "string" && typeof payload.uid === "string") {
      return { sessionId: payload.sid, userId: payload.uid };
    }
    return null;
  } catch {
    return null;
  }
}

export async function createUserSession(
  userId: string,
  activeOrganizationId: string | null
): Promise<{ token: string; sessionId: string }> {
  const rawId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const tokenHash = hashToken(rawId);

  const [created] = await db
    .insert(sessions)
    .values({
      userId,
      activeOrganizationId,
      tokenHash,
      expiresAt,
    })
    .returning();

  const token = await signSessionToken({ sessionId: created.id, userId });
  const isHttps =
    process.env.VERCEL === "1" ||
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"));
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return { token, sessionId: created.id };
}

export async function clearUserSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const verified = await verifySessionToken(token);
    if (verified) {
      await db.delete(sessions).where(eq(sessions.id, verified.sessionId));
    }
  }
  cookieStore.delete(SESSION_COOKIE);
}

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    timezone: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    isDemo: boolean;
    onboardingCompleted: boolean;
    onboardingStep: number;
    brandAccentColor: string;
    industry: string | null;
    timezone: string;
  };
  role: OrgRole;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, verified.sessionId))
    .limit(1);

  if (!session || session.expiresAt < new Date()) {
    return null;
  }

  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      emailVerified: users.emailVerified,
      timezone: users.timezone,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) return null;

  let orgId = session.activeOrganizationId;
  if (!orgId) {
    const [firstMembership] = await db
      .select()
      .from(organizationMembers)
      .where(eq(organizationMembers.userId, user.id))
      .limit(1);
    if (!firstMembership) return null;
    orgId = firstMembership.organizationId;
  }

  const [membership] = await db
    .select()
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, user.id)
      )
    )
    .limit(1);

  if (!membership) return null;

  const [org] = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      isDemo: organizations.isDemo,
      onboardingCompleted: organizations.onboardingCompleted,
      onboardingStep: organizations.onboardingStep,
      brandAccentColor: organizations.brandAccentColor,
      industry: organizations.industry,
      timezone: organizations.timezone,
    })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);

  if (!org) return null;

  return {
    sessionId: session.id,
    user,
    organization: org,
    role: membership.role,
  };
}

const ROLE_RANK: Record<OrgRole, number> = {
  viewer: 1,
  sales_rep: 2,
  admin: 3,
  owner: 4,
};

export function hasMinimumRole(role: OrgRole, minimum: OrgRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}

export async function requireAuth(minimumRole: OrgRole = "viewer"): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new AppError("Authentication required", 401, "UNAUTHORIZED");
  }
  if (!hasMinimumRole(ctx.role, minimumRole)) {
    throw new AppError(
      `Insufficient permissions: requires ${minimumRole} role`,
      403,
      "FORBIDDEN"
    );
  }
  return ctx;
}

export async function assertUserInOrganization(
  organizationId: string,
  userId: string
): Promise<void> {
  const [membership] = await db
    .select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.organizationId, organizationId),
        eq(organizationMembers.userId, userId)
      )
    )
    .limit(1);

  if (!membership) {
    throw new AppError(
      "Referenced user does not belong to this organization",
      403,
      "FORBIDDEN_CROSS_TENANT"
    );
  }
}
