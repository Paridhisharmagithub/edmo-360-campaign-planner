export function canAccessCampaignPlanner(role: string | null | undefined) {
  return role === "MARKETING";
}
