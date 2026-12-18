import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code = "REQUEST_FAILED") {
    super(message);
    this.name = "ApiError";
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status, headers: { "Cache-Control": "no-store" } });
  }
  if (error instanceof ZodError) {
    return Response.json({
      error: "The request contains invalid data.",
      code: "INVALID_INPUT",
      issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
    }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code: unknown }).code);
    if (code === "P2002") return Response.json({ error: "This operation conflicts with an existing record.", code: "CONFLICT" }, { status: 409, headers: { "Cache-Control": "no-store" } });
    if (code === "P2034") return Response.json({ error: "The record changed during this operation. Reload and try again.", code: "CONCURRENT_MODIFICATION" }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }
  console.error("Unhandled API error:", error);
  return Response.json({ error: "An unexpected error occurred.", code: "INTERNAL_ERROR" }, { status: 500, headers: { "Cache-Control": "no-store" } });
}

export function ok(data: unknown, status = 200) {
  return Response.json({ data }, { status, headers: { "Cache-Control": "no-store" } });
}
