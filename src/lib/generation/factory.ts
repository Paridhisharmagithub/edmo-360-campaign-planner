import type { TextGenerator } from "./contracts";
import { GroqGenerator } from "./groq.generator";
import { TemplateGenerator } from "./template.generator";

export type GeneratorProvider = "template" | "groq";

export function getGeneratorProvider(): GeneratorProvider {
  const provider = process.env.GENERATOR_PROVIDER ?? "template";
  if (provider !== "template" && provider !== "groq") {
    throw new Error(`Unsupported GENERATOR_PROVIDER '${provider}'. Use 'template' or 'groq'.`);
  }
  return provider;
}

export function getTextGenerator(): TextGenerator {
  return getGeneratorProvider() === "groq" ? new GroqGenerator() : new TemplateGenerator();
}
