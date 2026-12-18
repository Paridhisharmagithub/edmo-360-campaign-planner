import { ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessCampaignPlanner } from "@/lib/auth/permissions";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Please sign in to continue.", "UNAUTHORIZED");
  return user;
}

export async function requireMarketing() {
  const user = await requireUser();
  if (!canAccessCampaignPlanner(user.role)) {
    throw new ApiError(403, "This workspace is available to Marketing users only.", "FORBIDDEN");
  }
  return user;
}
