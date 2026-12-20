import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logEvent } from "./logger";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST", details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function apiSuccess<T>(data: T, status = 200, requestId?: string) {
  return NextResponse.json(
    {
      ok: true,
      data,
      requestId: requestId ?? crypto.randomUUID(),
    },
    { status }
  );
}

export function apiError(err: unknown, requestId?: string) {
  const id = requestId ?? crypto.randomUUID();

  if (err instanceof AppError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
        requestId: id,
      },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        requestId: id,
      },
      { status: 422 }
    );
  }

  logEvent("error", "Unhandled API error", {
    requestId: id,
    error: err instanceof Error ? err.message : String(err),
  });

  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal error occurred",
      },
      requestId: id,
    },
    { status: 500 }
  );
}
