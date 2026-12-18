import type { AssetDraft, BriefInput, ChannelRecommendation } from "@/lib/generation/contracts";
import { getGeneratorProvider, getTextGenerator } from "@/lib/generation/factory";

export function activeGenerationProvider() {
  return getGeneratorProvider();
}

export async function generateRecommendations(brief: BriefInput): Promise<ChannelRecommendation[]> {
  return getTextGenerator().generateRecommendations(brief);
}

export async function generateAssets(brief: BriefInput, recommendations: ChannelRecommendation[]): Promise<AssetDraft[]> {
  return getTextGenerator().generateAssets(brief, recommendations);
}
