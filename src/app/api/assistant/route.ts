import { NextRequest } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { aiConversations, aiMessages, organizations } from "@/db/schema";
import { apiError, apiSuccess, AppError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { runSalesAssistantQuery } from "@/lib/ai/assistant";

const AssistantQuerySchema = z.object({
  conversationId: z.string().uuid().optional(),
  question: z.string().min(2).max(1500),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const conversationId = req.nextUrl.searchParams.get("conversationId");

    const conversations = await db
      .select()
      .from(aiConversations)
      .where(
        and(
          eq(aiConversations.organizationId, ctx.organization.id),
          eq(aiConversations.userId, ctx.user.id)
        )
      )
      .orderBy(desc(aiConversations.updatedAt));

    let messages: Array<typeof aiMessages.$inferSelect> = [];
    const activeId = conversationId || conversations[0]?.id;
    if (activeId) {
      messages = await db
        .select()
        .from(aiMessages)
        .where(eq(aiMessages.conversationId, activeId))
        .orderBy(asc(aiMessages.createdAt));
    }

    return apiSuccess({ conversations, activeConversationId: activeId ?? null, messages });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const body = AssistantQuerySchema.parse(await req.json());

    let convId = body.conversationId;
    if (convId) {
      const [existingConv] = await db
        .select({ id: aiConversations.id })
        .from(aiConversations)
        .where(
          and(
            eq(aiConversations.id, convId),
            eq(aiConversations.organizationId, ctx.organization.id),
            eq(aiConversations.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!existingConv) {
        throw new AppError("Conversation not found", 404, "NOT_FOUND");
      }
    } else {
      const [created] = await db
        .insert(aiConversations)
        .values({
          organizationId: ctx.organization.id,
          userId: ctx.user.id,
          title: body.question.slice(0, 60),
        })
        .returning();
      convId = created.id;
    }

    await db.insert(aiMessages).values({
      conversationId: convId,
      role: "user",
      content: body.question,
    });

    const [org] = await db
      .select({ aiProviderConfig: organizations.aiProviderConfig })
      .from(organizations)
      .where(eq(organizations.id, ctx.organization.id))
      .limit(1);

    const res = await runSalesAssistantQuery({
      organizationId: ctx.organization.id,
      userId: ctx.user.id,
      question: body.question,
      aiModel: org?.aiProviderConfig.model,
    });

    const [assistantMsg] = await db
      .insert(aiMessages)
      .values({
        conversationId: convId,
        role: "assistant",
        content: res.answer,
        references: res.references,
      })
      .returning();

    await db
      .update(aiConversations)
      .set({ updatedAt: new Date() })
      .where(eq(aiConversations.id, convId));

    return apiSuccess({
      conversationId: convId,
      message: assistantMsg,
      providerUsed: res.providerUsed,
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireAuth("viewer");
    const id = req.nextUrl.searchParams.get("conversationId");
    if (!id) throw new AppError("conversationId is required", 400, "BAD_REQUEST");

    await db
      .delete(aiConversations)
      .where(
        and(
          eq(aiConversations.id, id),
          eq(aiConversations.organizationId, ctx.organization.id),
          eq(aiConversations.userId, ctx.user.id)
        )
      );

    return apiSuccess({ deleted: true });
  } catch (err) {
    return apiError(err);
  }
}
