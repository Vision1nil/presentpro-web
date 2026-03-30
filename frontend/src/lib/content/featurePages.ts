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
          "It works well for interviews, presentations, demos, roleplay, DECA, and any response where the content of your answer matters as much as delivery.",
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
    title: "Choose from 300+ real-world drills and practice the exact kind of speaking situation you need.",
    description:
      "PresentPro's drill library is built for realistic preparation. Users can rehearse interviews, presentations, demos, and roleplay-style prompts that map much more closely to the actual moment they are preparing for, instead of practicing in the abstract.",
    ctaLabel: "Try PresentPro",
    ctaHref: "/demo",
    bottomCtaTitle: "Practice the real situation, not a watered-down version of it.",
    bottomCtaBody:
      "Use a drill that matches the stakes, topic, and pressure of the event you actually care about.",
    metadataTitle: "Real World Practice Drills for Interviews, Presentations, and Demos",
    metadataDescription:
      "Explore how PresentPro's real-world drills help users rehearse interviews, DECA-style prompts, demos, and presentation scenarios that feel like the real thing.",
    heroPanelTitle: "Drill library snapshot",
    heroPanelSummary:
      "A practice catalog built around realistic speaking situations, not filler prompts that feel disconnected from the real event.",
    heroHighlights: [
      { label: "Drills", value: "300+", note: "real-world speaking scenarios ready to run" },
      { label: "Formats", value: "Multi-mode", note: "interviews, demos, presentations, roleplay" },
      { label: "Setup", value: "Custom", note: "shape the drill around your topic and context" },
    ],
    proofItems: [
      { value: "Real-world", label: "formats built around actual speaking situations and stakes" },
      { value: "Wide coverage", label: "drills spanning interviews, presentations, and demos" },
      { value: "Fast start", label: "less setup time before the first rep begins" },
    ],
    howItWorksTitle: "A simple loop that gets users into realistic practice quickly.",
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
    sections: [
      {
        eyebrow: "Coverage",
        title: "A library built to help users rehearse for actual moments that matter.",
        body:
          "This is not a random prompt generator. The drill library is there to help users rehearse for concrete speaking situations: interviews, DECA-style roleplay, presentation delivery, demos, and other moments where structure and clarity matter under pressure.",
        bulletPoints: [
          "Interview-style question sets and category practice",
          "Presentation, pitch, and demo rehearsal scenarios",
          "Roleplay and situational speaking drills",
        ],
        visualTitle: "Drill mix",
        visualItems: [
          "Role-specific prompts",
          "Competition-ready practice formats",
          "Scenario framing that feels usable immediately",
        ],
      },
      {
        eyebrow: "Execution",
        title: "Move from selection to practice without losing momentum.",
        body:
          "Users should be able to open a drill, understand what it is for, and start speaking quickly. The value is partly in the breadth of the library, but equally in how fast it gets someone into a useful rep.",
        bulletPoints: [
          "Quick route from drill selection to live practice",
          "Enough context to make the rep feel specific",
          "Repeatable structure for focused improvement",
        ],
        visualTitle: "What the page should communicate",
        visualItems: [
          "Less browsing, more speaking",
          "Specificity without setup bloat",
          "Faster path to useful reps",
        ],
      },
    ],
    faqItems: [
      {
        question: "What kinds of drills are included?",
        answer:
          "The library covers interviews, presentations, demos, roleplay-style scenarios, and other structured speaking reps designed to feel close to real situations.",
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
    title: "See the top weaknesses showing up across recent sessions and know what to work on next.",
    description:
      "Improvement Plans look across recent practice instead of treating every session as isolated. PresentPro surfaces the top issues from your last 5 sessions, shows the evidence behind them, and helps you decide what deserves the next block of practice.",
    ctaLabel: "Try PresentPro",
    ctaHref: "/demo",
    bottomCtaTitle: "Build a practice rhythm around the issues that keep repeating.",
    bottomCtaBody:
      "Use recent sessions to decide what needs repetition, what is stabilizing, and what can wait.",
    metadataTitle: "Improvement Plans for Repeated Speaking Practice",
    metadataDescription:
      "Learn how PresentPro turns multiple practice sessions into improvement plans that surface recurring weak points and clearer next priorities.",
    heroPanelTitle: "Improvement plan snapshot",
    heroPanelSummary:
      "A higher-level view that ranks recurring weak points instead of making users react to one session at a time.",
    heroHighlights: [
      { label: "Trend view", value: "Recent sessions", note: "patterns surfaced across more than one rep" },
      { label: "Priority", value: "Ranked", note: "the most important issue stays on top" },
      { label: "Focus", value: "Practical", note: "recommendations framed for the next practice block" },
    ],
    proofItems: [
      { value: "Pattern-based", label: "see what keeps showing up rather than overreacting to one run" },
      { value: "Prioritized", label: "know which issue matters most before the next practice block" },
      { value: "Progress-aware", label: "spot what is improving and what remains unstable" },
    ],
    howItWorksTitle: "A simple loop that turns recent sessions into clearer next priorities.",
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
        title: "Set the next focus block",
        body: "Use the plan to decide what deserves repetition next, then turn it into a focused 7-day plan through conversation.",
      },
    ],
    sections: [
      {
        eyebrow: "Pattern Recognition",
        title: "A plan built from repetition, not one-off impressions.",
        body:
          "Improvement Plans should feel different from a single-session feedback page. Their job is to reveal recurrence. When the same structural issue, weak example, or focus problem keeps appearing across recent sessions, the plan should make that visible and hard to ignore.",
        bulletPoints: [
          "Highlight themes that repeat across recent sessions",
          "Separate stable strengths from unstable ones",
          "Avoid over-weighting one unusually good or bad attempt",
        ],
        visualTitle: "What the plan emphasizes",
        visualItems: [
          "Recurring weak points",
          "Evidence pulled from recent sessions",
          "A clear top-priority focus area",
        ],
      },
      {
        eyebrow: "Practice Strategy",
        title: "Help users decide what to work on before they hit record again.",
        body:
          "The point is not only to diagnose performance. It is to organize a smarter practice process. Users should leave the page with a clearer sense of what the next block of reps should target, and what can wait.",
        bulletPoints: [
          "Prioritize one or two issues instead of five at once",
          "Keep the next practice block focused and measurable",
          "Make progress feel easier to track over time",
        ],
        visualTitle: "Decision support",
        visualItems: [
          "What to repeat",
          "What to refine",
          "What can wait until later",
        ],
      },
    ],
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
