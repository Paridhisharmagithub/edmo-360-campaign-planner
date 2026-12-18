import { getCurrentUser } from "@/lib/auth/session";
import { errorResponse, ok } from "@/lib/api";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return ok({ user });
  } catch (error) {
    return errorResponse(error);
  }
}
