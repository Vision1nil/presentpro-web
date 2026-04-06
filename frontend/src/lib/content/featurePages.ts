export const featurePageSlugs = [
  "in-depth-feedback",
  "real-world-drills",
  "improvement-plans",
] as const;

export type FeaturePageSlug = (typeof featurePageSlugs)[number];

type FeatureProofItem = {
  value: string;
  label: string;
};

type FeatureHeroHighlight = {
  label: string;
  value: string;
  note: string;
};

type FeatureHowItWorksStep = {
  step: string;
  title: string;
  body: string;
};

type FeatureSection = {
  eyebrow: string;
  title: string;
  body: string;
  bulletPoints: string[];
  visualTitle: string;
  visualItems: string[];
};

type FeatureKnowledgeSection = {
  eyebrow: string;
  title: string;
  cards: Array<{
    label: string;
    title: string;
  }>;
};

type FeatureFaqItem = {
  question: string;
  answer: string;
};

export type FeaturePageContent = {
  slug: FeaturePageSlug;
  navLabel: string;
  navStat: string;
  navSummary: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  bottomCtaTitle: string;
  bottomCtaBody: string;
  metadataTitle: string;
  metadataDescription: string;
  heroPanelTitle: string;
  heroPanelSummary: string;
  heroHighlights: FeatureHeroHighlight[];
  proofItems: FeatureProofItem[];
  howItWorksTitle: string;
  howItWorks: FeatureHowItWorksStep[];
  sections: FeatureSection[];
  knowledgeSection?: FeatureKnowledgeSection;
  faqItems?: FeatureFaqItem[];
};

export const featurePages: Record<FeaturePageSlug, FeaturePageContent> = {
  "in-depth-feedback": {
    slug: "in-depth-feedback",
    navLabel: "In-Depth Feedback",
    navStat: "After every run",
    navSummary: "Post-session diagnostic for structure, clarity, detail, and focus.",
    eyebrow: "Feature 01",
    title: "Get specific feedback to improve your response.",
    description:
      "After each practice run, PresentPro gives feedback beyond just delivery by pushing back on your ideas, pointing out where your response feels weak or underdeveloped, and offering industry-specific insights you can build on through coach conversation.",
    ctaLabel: "Try PresentPro",
    ctaHref: "/demo",
    bottomCtaTitle: "Get direct feedback before the real attempt.",
    bottomCtaBody:
      "Practice once, see what broke down, and walk into the next round with a clearer plan.",
    metadataTitle: "In-Depth Feedback for Presentation and Interview Practice",
    metadataDescription:
      "See what PresentPro's in-depth feedback reveals after each practice run, from weak examples to structural gaps and the next priority to fix.",
    heroPanelTitle: "Session diagnostic snapshot",
    heroPanelSummary: "",
    heroHighlights: [
      { label: "Structure", value: "82/100", note: "Strong opening, middle needs clearer transitions" },
      { label: "Detail", value: "71/100", note: "Examples need more specificity and proof" },
      { label: "Clarity", value: "76/100", note: "Main point lands, but supporting language drifts" },
    ],
    proofItems: [],
    howItWorksTitle: "A simple feedback loop that leads to improvement.",
    howItWorks: [
      {
        step: "01",
        title: "Finish a practice run",
        body: "Record the response, interview, or drill you are preparing for using real questions and timing.",
      },
      {
        step: "02",
        title: "Review the coach notes",
        body: "Get industry specific insights on improvements to your ideas, and identify areas that need more depth or clarity.",
      },
      {
        step: "03",
        title: "Talk with the coach",
        body: "Dig deeper on ideas and concepts you struggle with through a back-and-forth conversation.",
      },
    ],
    sections: [],
    knowledgeSection: {
      eyebrow: "Coach Advantage",
      title: "Feedback pulls from a large knowledge bank, going past a generic GPT response.",
      cards: [
        {
          label: "Industry context",
          title: "Grounded in your field",
        },
        {
          label: "Idea pushback",
          title: "Pushes on weak ideas",
        },
        {
          label: "Back-and-forth depth",
          title: "Builds stronger answers",
        },
      ],
    },
    faqItems: [
      {
        question: "Is this only feedback on delivery?",
        answer:
          "No. PresentPro also pushes on the quality of your ideas, where your answer feels thin, and what needs more depth or clarity.",
      },
      {
        question: "How is this different from asking ChatGPT for feedback?",
        answer:
          "The coach conversation is built for speaking practice and pulls from a much larger bank of industry-specific knowledge, examples, and expectations tied to the scenario you are preparing for.",
      },
      {
        question: "Can I ask follow-up questions about the feedback?",
        answer:
          "Yes. You can keep digging into weak points through coach conversation instead of stopping at a single summary.",
      },
      {
        question: "What kind of practice does this work best for?",
        answer:
          "It works well for interviews, presentations, DECA roleplays, and any response where the content of your answer matters as much as delivery.",
      },
      {
        question: "Can I use PresentPro for interview prep?",
        answer:
          "Yes. It is a great interview prep tool because it helps you practice with realistic prompts, strengthen the substance of your answers, and get more specific feedback than a generic chat tool.",
      },
      {
        question: "Can I use PresentPro for DECA prep?",
        answer:
          "Yes. It is a great DECA preparation tool because it helps you rehearse roleplay-style responses, improve the quality of your ideas, and work through weak spots with targeted coach feedback.",
      },
    ],
  },
  "real-world-drills": {
    slug: "real-world-drills",
    navLabel: "Real World Drills",
    navStat: "300+ drills",
    navSummary: "Interview, presentation, demo, and roleplay scenarios ready to run.",
    eyebrow: "Feature 02",
    title: "Choose from 300+ real-world drills",
    description:
      "PresentPro's drill library is built from questions straight from real world situations such as consulting, finance, and tech interviews. Furthermore, use the 250+ fresh and realistic DECA roleplay scenarios with the ability to generate your own to practice with new material every time.",
    ctaLabel: "Try PresentPro",
    ctaHref: "/demo",
    bottomCtaTitle: "Practice realistic fresh scenarios",
    bottomCtaBody:
      "Use one of the 300+ built in drills, bring your own, or generate a new tailored one.",
    metadataTitle: "Real World Practice Drills for Interviews, DECA Roleplays, and Presentations",
    metadataDescription:
      "Explore how you can use PresentPro to practice with fresh real-world drills, for interview scenarios and DECA roleplay. Generate tailored AI generated scenarios for your actual needs.",
    heroPanelTitle: "Drill library snapshot",
    heroPanelSummary: "",
    heroHighlights: [
      { label: "Drills", value: "300+", note: "real-world speaking scenarios ready to run" },
      { label: "Formats", value: "Multi-mode", note: "interviews, DECA roleplays, presentations" },
      { label: "Setup", value: "Custom", note: "shape the drill around your topic and context" },
    ],
    proofItems: [],
    howItWorksTitle: "Fresh realistic practice every time.",
    howItWorks: [
      {
        step: "01",
        title: "Choose the scenario",
        body: "Start with a drill that matches the setting, pressure, and speaking format you need to prepare for.",
      },
      {
        step: "02",
        title: "Customize the context",
        body: "Adjust the topic, audience, or framing so the rep feels closer to the real interview, roleplay, pitch, or presentation.",
      },
      {
        step: "03",
        title: "Run repeated reps",
        body: "Stay in the same practice lane long enough to improve instead of switching between unrelated prompts.",
      },
    ],
    sections: [],
    knowledgeSection: {
      eyebrow: "AI Scenarios",
      title: "AI Generated scenarios that are generated by being grounded in real world situations to keep practice fresh.",
      cards: [
        {
          label: "Real-world base",
          title: "Built from realistic practice formats",
        },
        {
          label: "Customizable",
          title: "Adjust the scenario to fit your exact context",
        },
        {
          label: "Upload your own",
          title: "Bring your own scenario and turn it into a drill",
        },
      ],
    },
    faqItems: [
      {
        question: "What kinds of drills are included?",
        answer:
          "The library covers interviews, presentations, DECA roleplays, and other structured speaking reps designed to feel close to real situations.",
      },
      {
        question: "Can I practice the same type of scenario more than once?",
        answer:
          "Yes. The point is repeated, realistic reps so you can improve within one speaking format instead of bouncing between unrelated prompts.",
      },
      {
        question: "Are the drills generic prompts?",
        answer:
          "No. The drills are meant to feel more like actual speaking situations with clearer context and stronger structure.",
      },
    ],
  },
  "improvement-plans": {
    slug: "improvement-plans",
    navLabel: "Improvement Plans",
    navStat: "Built from 5 sessions",
    navSummary: "Top 3 weaknesses surfaced from recent practice, with clearer next priorities.",
    eyebrow: "Feature 03",
    title: "Improve consistent weaknesses across recent sessions",
    description:
      "Improvement Plans look across your 5 most recent sessions and identifies the top issues, shows evidence behind them, and helps you decide what to practice next.",
    ctaLabel: "Try PresentPro",
    ctaHref: "/demo",
    bottomCtaTitle: "Build a practice rhythm around the issues that keep repeating.",
    bottomCtaBody:
      "Use recent sessions to decide what needs repetition, what is stabilizing, and what can wait.",
    metadataTitle: "Improvement Plans for Repeated Speaking Practice",
    metadataDescription:
      "Learn how PresentPro turns multiple practice sessions into improvement plans that surface recurring weak points and clearer next priorities.",
    heroPanelTitle: "Improvement plan snapshot",
    heroPanelSummary: "",
    heroHighlights: [
      { label: "Trend view", value: "Recent sessions", note: "patterns surfaced across more than one rep" },
      { label: "Priority", value: "Ranked", note: "the most important issue stays on top" },
      { label: "Focus", value: "Practical", note: "recommendations framed for the next practice block" },
    ],
    proofItems: [],
    howItWorksTitle: "Understand what is consistently messing you up",
    howItWorks: [
      {
        step: "01",
        title: "Complete several sessions",
        body: "Practice enough times for recurring weak spots to show up clearly across the last 5 sessions.",
      },
      {
        step: "02",
        title: "Review the pattern summary",
        body: "See the top 3 weaknesses, the evidence behind them, and which strengths are starting to hold.",
      },
      {
        step: "03",
        title: "Use resources to improve",
        body: "Create a plan or use the already compiled resources to fix the issues.",
      },
    ],
    sections: [],
    knowledgeSection: {
      eyebrow: "7-Day Plan",
      title: "Turn recent sessions into a focused 7-day improvement plan.",
      cards: [
        {
          label: "Top priorities",
          title: "See the top 3 weaknesses to fix first",
        },
        {
          label: "Daily focus",
          title: "Break practice into clear next steps for the week",
        },
        {
          label: "Coach support",
          title: "Use coach conversation to build the plan out further",
        },
      ],
    },
    faqItems: [
      {
        question: "What is an Improvement Plan based on?",
        answer:
          "It looks across your recent sessions and surfaces the top recurring issues instead of reacting to one run in isolation.",
      },
      {
        question: "How many sessions does it use?",
        answer:
          "The plan is designed around your recent practice history so recurring weak points become visible and easier to prioritize.",
      },
      {
        question: "What do I do after I see the plan?",
        answer:
          "Use it to decide what to repeat, what to refine, and what deserves the next block of focused practice.",
      },
    ],
  },
};

export const featurePageList = featurePageSlugs.map((slug) => featurePages[slug]);

export function getFeaturePageBySlug(slug: string): FeaturePageContent | null {
  if (slug in featurePages) {
    return featurePages[slug as FeaturePageSlug];
  }

  return null;
}
