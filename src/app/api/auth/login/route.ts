import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { ApiError, errorResponse, ok } from "@/lib/api";

const schema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(200)
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      throw new ApiError(401, "Email or password is incorrect.", "INVALID_CREDENTIALS");
    }
    await createSession(user.id);
    return ok({ id: user.id, email: user.email, name: user.name, role: user.role });
  } catch (error) {
    return errorResponse(error);
  }
}
