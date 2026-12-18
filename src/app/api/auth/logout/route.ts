import { destroySession } from "@/lib/auth/session";
import { errorResponse, ok } from "@/lib/api";

export async function POST() {
  try {
    await destroySession();
    return ok({ signedOut: true });
  } catch (error) {
    return errorResponse(error);
  }
}
