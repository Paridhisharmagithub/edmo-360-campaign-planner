import type { AssetDraft, BriefInput, ChannelRecommendation, TextGenerator } from "./contracts";

const CHANNELS = [
  {
    channel: "META",
    type: "META_AD" as const,
    share: 0.35,
    cpr: 1200,
    fit: 91,
    audience: "Working professionals aged 25–45",
    rationale: "Strong reach and interest-based targeting for professionals exploring flexible graduate study."
  },
  {
    channel: "LINKEDIN",
    type: "LINKEDIN_AD" as const,
    share: 0.20,
    cpr: 5500,
    fit: 86,
    audience: "Mid-career professionals and team leads",
    rationale: "Professional context makes this a strong fit for career-focused program discovery."
  },
  {
    channel: "GOOGLE_SEARCH",
    type: "GOOGLE_AD" as const,
    share: 0.30,
    cpr: 3500,
    fit: 89,
    audience: "People actively searching for MBA programs",
    rationale: "Captures high-intent prospects already comparing MBA programs and formats."
  },
  {
    channel: "RETARGETING",
    type: "RETARGETING_AD" as const,
    share: 0.15,
    cpr: 1800,
    fit: 82,
    audience: "Previous website visitors and event-page engagers",
    rationale: "Re-engages people who have already shown interest and may need a reminder."
  },
  {
    channel: "ORGANIC_SOCIAL",
    type: "ORGANIC_POST" as const,
    share: 0,
    cpr: 900,
    fit: 78,
    audience: "Existing followers, alumni and lookalike communities",
    rationale: "Adds credibility and shareable event awareness through the university community."
  },
  {
    channel: "EMAIL",
    type: "EMAIL" as const,
    share: 0,
    cpr: 600,
    fit: 84,
    audience: "Consented inquiries and relevant prospect lists",
    rationale: "Supports cost-efficient follow-up with people who have already opted in."
  }
];

function allocateBudget(total: number, share: number) {
  return Math.round(total * share);
}

function audienceFit(channel: string, baseScore: number, brief: BriefInput) {
  const audience = brief.targetAudience.toLowerCase();
  let adjustment = 0;
  if (channel === "LINKEDIN" && /professional|manager|executive|working|career|team lead/.test(audience)) adjustment += 6;
  if (channel === "GOOGLE_SEARCH" && /research|search|compare|looking for|considering/.test(audience)) adjustment += 5;
  if (channel === "META" && /prospective|broad|community|early-career|alumni/.test(audience)) adjustment += 3;
  if (channel === "EMAIL" && /inquir|existing|opted|alumni|prospect/.test(audience)) adjustment += 5;
  if (channel === "RETARGETING" && /visited|website|engaged|inquir/.test(audience)) adjustment += 4;
  if (brief.eventType.toLowerCase().includes("webinar") && ["META", "EMAIL"].includes(channel)) adjustment += 2;
  return Math.max(0, Math.min(100, baseScore + adjustment));
}

export class TemplateGenerator implements TextGenerator {
  async generateRecommendations(brief: BriefInput): Promise<ChannelRecommendation[]> {
    let allocated = 0;
    const paidChannels = CHANNELS.filter((item) => item.share > 0);
    return CHANNELS.map((item) => {
      const paidIndex = paidChannels.findIndex((channel) => channel.channel === item.channel);
      const budgetCents = item.share === 0
        ? 0
        : paidIndex === paidChannels.length - 1
          ? brief.paidBudgetCents - allocated
          : allocateBudget(brief.paidBudgetCents, item.share);
      allocated += budgetCents;
      const fitScore = audienceFit(item.channel, item.fit, brief);
      return {
        channel: item.channel,
        audience: `${item.audience}; priority segment: ${brief.targetAudience}`,
        rationale: `${item.rationale} This channel is recommended for the ${brief.eventType.toLowerCase()} promoting ${brief.program}; the fit score also reflects the audience details in this brief.`,
        fitScore,
        budgetCents,
        costPerRegistrationCents: item.cpr,
        estimatedRegistrations: Math.floor(budgetCents / item.cpr),
        selected: fitScore >= 82
      };
    });
  }

  async generateAssets(brief: BriefInput, recommendations: ChannelRecommendation[]): Promise<AssetDraft[]> {
    const selected = recommendations.filter((item) => item.selected);
    const assets: AssetDraft[] = selected.map((item) => {
      const type = CHANNELS.find((channel) => channel.channel === item.channel)?.type ?? "META_AD";
      const channelCopy: Record<string, { headline: string; primaryText: string }> = {
        META: {
          headline: `Explore your next chapter with ${brief.program}`,
          primaryText: `Thinking about your next step? Join Connected University for ${brief.title}. Explore the ${brief.program}, meet the team and get your questions answered.`
        },
        LINKEDIN: {
          headline: `${brief.program} for working professionals`,
          primaryText: `Make time for informed program research. Join Connected University's ${brief.eventType.toLowerCase()} to explore the ${brief.program} format, curriculum and learning experience.`
        },
        GOOGLE_SEARCH: {
          headline: `Explore ${brief.program}`,
          primaryText: `Join the Connected University ${brief.program} information session. Get program details and ask questions.`
        },
        RETARGETING: {
          headline: `Still exploring ${brief.program}?`,
          primaryText: `Continue your research with Connected University. Join ${brief.title} and get answers to the questions that matter to you.`
        },
        ORGANIC_SOCIAL: {
          headline: `Join the ${brief.program} conversation`,
          primaryText: `We're hosting ${brief.title}. Share this with someone exploring graduate business education and join the conversation with Connected University.`
        },
        EMAIL: {
          headline: `You're invited: ${brief.program} information session`,
          primaryText: `Hello,

You are invited to ${brief.title}. Meet the Connected University team, learn about the ${brief.program} and bring your questions.

We hope to see you there.`
        }
      };
      const copy = channelCopy[item.channel] ?? channelCopy.META;
      return {
        type,
        channel: item.channel,
        title: `${item.channel.replaceAll("_", " ")} campaign copy`,
        content: {
          headline: copy.headline,
          description: type === "GOOGLE_AD" ? `Explore the ${brief.program} at Connected University. Join our live webinar.` : `Join Connected University for ${brief.title}. Explore the ${brief.program}, ask questions and learn about the program experience.`,
          primaryText: copy.primaryText,
          ...(type === "EMAIL" ? { subject: copy.headline, previewText: `Join Connected University for ${brief.title}.` } : {}),
          callToAction: "Register now",
          destination: "https://connected-university.example.edu/events"
        }
      };
    });

    assets.push({
      type: "LANDING_PAGE",
      channel: null,
      title: "Event landing page",
      content: {
        headline: brief.title,
        subheadline: `Explore ${brief.program} at Connected University. Join our upcoming ${brief.eventType.toLowerCase()} to learn more.`,
        body: `Meet the Connected University team, understand the learning experience and get answers to your questions about ${brief.program}.`,
        eventDate: brief.eventStartsAt,
        timezone: brief.timezone,
        callToAction: "Save my place"
      }
    });

    assets.push({
      type: "REGISTRATION_FORM",
      channel: null,
      title: "Event registration form",
      content: {
        fields: [
          { id: "firstName", label: "First name", type: "text", required: true },
          { id: "lastName", label: "Last name", type: "text", required: true },
          { id: "email", label: "Email address", type: "email", required: true },
          { id: "programInterest", label: "Program of interest", type: "text", required: false },
          { id: "emailConsent", label: "I agree to receive event-related email updates from Connected University.", type: "checkbox", required: true }
        ],
        submitLabel: "Register for the event"
      }
    });

    return assets;
  }
}
