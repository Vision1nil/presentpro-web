import fs from "node:fs";
import path from "node:path";

export type BlogIdeaRow = {
  category: string;
  title: string;
  keyPoints: string[];
  structure: string[];
  priority: number;
};

type OptimizedIdeaMeta = {
  title: string;
  slug: string;
  intent: string;
  structure: string[];
  presentProAngle: string;
};

export type BlogSection = {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

export type BlogFaq = {
  question: string;
  answer: string;
};

export type BlogPost = {
  slug: string;
  title: string;
  category: string;
  categorySlug: string;
  priority: number;
  publishedAt: string;
  description: string;
  excerpt: string;
  eyebrow: string;
  readingTime: string;
  keyPoints: string[];
  structure: string[];
  sections: BlogSection[];
  faq: BlogFaq[];
  relatedSlugs: string[];
  author: {
    name: string;
    credentials?: string;
  };
};

export type BlogCategorySummary = {
  name: string;
  slug: string;
  description: string;
  audience: string;
  count: number;
  topPostSlugs: string[];
};

const BLOG_TABLE_HEADER = "Category\tTitle\tKey Points\tStructure\tPriority";
const BLOG_BASE_DATE = "2026-03-15T00:00:00.000Z";
const BLOG_IDEA_FALLBACK_ROW: BlogIdeaRow = {
  category: "Research & Trends",
  title: "Top 2026 Presentation Statistics You Must Know Before Your Next Presentation",
  keyPoints: [
    "High-signal presentation benchmarks",
    "Virtual presentation adoption",
    "Slide and visual recall data",
    "How presenters should use the numbers",
  ],
  structure: [
    "Intro to why benchmarks matter",
    "Break down the most important stats",
    "Translate stats into presentation decisions",
    "Conclusion and CTA",
  ],
  priority: 5,
};
const categoryContext: Record<string, { description: string; audience: string; angle: string }> = {
  "Presentation Skills": {
    description:
      "Core speaking mechanics, audience connection, clarity, and delivery habits for everyday presenters.",
    audience: "Speakers who want stronger delivery fundamentals.",
    angle:
      "Presenters get better faster when they can translate broad speaking advice into concrete drills and specific on-stage behaviors.",
  },
  "Slide Design & Visuals": {
    description:
      "Practical guidance for slide clarity, visual hierarchy, chart design, and cleaner deck decisions.",
    audience: "Teams building decks that need to land quickly.",
    angle:
      "Most weak decks fail because they overload the audience. The fastest path to better slides is ruthless simplification paired with visual intent.",
  },
  "Storytelling & Structure": {
    description:
      "Narrative frameworks, message architecture, hooks, and sequencing for talks that people remember.",
    audience: "Presenters who need their message to stick.",
    angle:
      "A presentation becomes easier to deliver when the structure does more of the work. Good sequencing reduces cognitive load for both the audience and the speaker.",
  },
  "Practice & Rehearsal": {
    description:
      "Rehearsal systems, feedback loops, recording habits, and deliberate practice routines.",
    audience: "Anyone trying to improve through focused practice instead of guesswork.",
    angle:
      "Practice matters most when it is structured. Recording, targeted feedback, and small experiments create compounding gains over time.",
  },
  "Anxiety & Confidence": {
    description:
      "Mental and physical strategies for reducing speaking anxiety and building stronger confidence.",
    audience: "Presenters managing nerves before or during a talk.",
    angle:
      "Confidence is rarely an inborn trait. It usually comes from systems that calm the body, simplify the task, and create proof through preparation.",
  },
  "Corporate & Professional": {
    description:
      "Workplace communication for executives, meetings, updates, boardrooms, and career growth.",
    audience: "Professionals whose speaking quality affects influence and promotion.",
    angle:
      "Professional presentations succeed when they are concise, decision-oriented, and tuned to audience incentives rather than the presenter’s preferences.",
  },
  "Interviews & Roleplay": {
    description:
      "Interview prep, mock roleplays, Q&A handling, and conversational answer structure.",
    audience: "Candidates, sellers, and students preparing for high-stakes evaluation settings.",
    angle:
      "Interview performance improves when answers are structured, examples are rehearsed, and delivery stays conversational under pressure.",
  },
  "Industry-Specific": {
    description:
      "Presentation approaches adapted to technical, academic, fundraising, investor, and sector-specific settings.",
    audience: "Presenters working inside specialized contexts with different expectations.",
    angle:
      "Context changes what good looks like. The strongest presentations borrow universal principles but adapt the language, proof, and pacing to the room.",
  },
  "Tools & Templates": {
    description:
      "Software, template, and workflow recommendations for preparing and delivering presentations.",
    audience: "Presenters looking for practical shortcuts and setup guidance.",
    angle:
      "Tools should reduce friction, not add it. The right choice is usually the one that supports clarity, practice speed, and consistency.",
  },
  "Case Studies & Success Stories": {
    description:
      "Examples, breakdowns, and lessons from presentations that worked or failed in memorable ways.",
    audience: "Readers who learn best from concrete examples.",
    angle:
      "Case studies make presentation advice easier to apply because they show which choices changed the outcome and why those choices mattered.",
  },
  "Virtual Presentations": {
    description:
      "Remote speaking guidance for Zoom, Teams, webinars, and recorded online delivery.",
    audience: "Presenters who need to look composed and engaging on camera.",
    angle:
      "Virtual presentations demand different mechanics. Framing, pacing, interaction, and redundancy matter more when the room is distributed.",
  },
  "Student/Competition": {
    description:
      "Presentation prep for DECA, classrooms, academic settings, and student competitions.",
    audience: "Students practicing under scoring rubrics and time pressure.",
    angle:
      "Students improve fastest when they prepare against clear judging criteria, rehearse transitions, and learn to stay calm through Q&A.",
  },
  "Research & Trends": {
    description:
      "Data-backed trends and benchmarks that shape how modern presentations are planned and delivered.",
    audience: "Readers looking for market context and benchmark data.",
    angle:
      "Trend roundups help presenters prioritize what actually matters instead of optimizing for outdated presentation advice.",
  },
};

let memoizedPosts: BlogPost[] | null = null;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toLowerPhrase(value: string): string {
  return value.replace(/[.]/g, "").trim().toLowerCase();
}

function toTitleCase(value: string): string {
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function humanList(values: string[]): string {
  if (values.length <= 1) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

function splitList(value: string): string[] {
  return value
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => item.replace(/\s+/g, " "));
}

function resolveIdeasPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "..", "docs", "blogideas.md"),
    path.resolve(process.cwd(), "docs", "blogideas.md"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("Unable to locate docs/blogideas.md for blog content generation.");
}

function resolveOptimizedIdeasPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "..", "docs", "presentpro_blog_ideas_optimized.md"),
    path.resolve(process.cwd(), "docs", "presentpro_blog_ideas_optimized.md"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "Unable to locate docs/presentpro_blog_ideas_optimized.md for blog content generation.",
  );
}

function parseOptimizedIdeasMap(): Map<string, OptimizedIdeaMeta> {
  const file = fs.readFileSync(resolveOptimizedIdeasPath(), "utf8");
  const blocks = file.split(/\n## /).flatMap((section) =>
    [...section.matchAll(
      /### \d+\. (.+?)\n\n- Original: (.+?)\n\n- Slug: `(.+?)`\n\n- Intent: (.+?)\n\n- Structure: (.+?)\n\n- PresentPro angle: (.+?)(?:\n\n|$)/gs,
    )],
  );

  if (blocks.length !== 100) {
    throw new Error(`Expected 100 optimized blog ideas but parsed ${blocks.length}.`);
  }

  return new Map(blocks.map((match) => [
    match[2],
    {
      title: match[1],
      slug: match[3],
      intent: match[4],
      structure: match[5].split("•").map((item) => item.trim()).filter(Boolean),
      presentProAngle: match[6].trim(),
    },
  ]));
}

function parseIdeasTable(): BlogIdeaRow[] {
  const file = fs.readFileSync(resolveIdeasPath(), "utf8");
  const lines = file.split(/\r?\n/);
  const tableStartIndex = lines.findIndex((line) => line.startsWith(BLOG_TABLE_HEADER));

  if (tableStartIndex === -1) {
    throw new Error("docs/blogideas.md is missing the blog ideas table header.");
  }

  const rows: BlogIdeaRow[] = [];
  let buffer = "";

  for (const rawLine of lines.slice(tableStartIndex + 1)) {
    const line = rawLine.trimEnd();

    if (!line.trim()) {
      continue;
    }

    if (line.startsWith("Each category groups")) {
      break;
    }

    buffer = buffer ? `${buffer} ${line.trim()}` : line.trim();
    const parts = buffer.split("\t");

    if (parts.length < 5) {
      continue;
    }

    const [category, title, keyPoints, structure, priorityValue] = parts;
    rows.push({
      category,
      title,
      keyPoints: splitList(keyPoints),
      structure: splitList(structure),
      priority: Number.parseInt(priorityValue, 10) || 1,
    });
    buffer = "";
  }

  if (rows.length < 99) {
    throw new Error(
      `Expected at least 99 blog ideas before fallback but parsed ${rows.length}. Check docs/blogideas.md for malformed tab-delimited rows or missing columns.`,
    );
  }

  if (rows.length < 100) {
    rows.unshift(BLOG_IDEA_FALLBACK_ROW);
  }

  if (rows.length !== 100) {
    throw new Error(
      `Expected 100 blog ideas but parsed ${rows.length}. Check docs/blogideas.md for malformed tab-delimited rows or missing columns.`,
    );
  }

  return rows;
}

function buildDescription(row: BlogIdeaRow): string {
  const context = categoryContext[row.category];
  const opening = humanList(row.keyPoints.slice(0, 3).map((item) => item.toLowerCase()));
  return `${row.title}. A practical ${row.category.toLowerCase()} guide covering ${opening} with examples, mistakes to avoid, and a clear method you can use right away.`;
}

function buildExcerpt(row: BlogIdeaRow): string {
  const context = categoryContext[row.category];
  return `${context.angle} This article shows you what to focus on, how to practice it, and what usually goes wrong when people try to improve ${row.title.toLowerCase()}.`;
}

function buildQuickAnswer(row: BlogIdeaRow): string {
  const [first, second, third] = row.keyPoints;
  return `${row.title} gets easier when you stop treating it like a vague confidence problem and start treating it like a communication system. Focus first on ${toLowerPhrase(first ?? "clarity")}, then tighten ${toLowerPhrase(second ?? "structure")} and ${toLowerPhrase(third ?? "delivery")}. Most people improve faster by simplifying what they are trying to say, rehearsing it out loud, and making a few visible adjustments instead of searching for a perfect style.`;
}

function buildExample(row: BlogIdeaRow): string[] {
  const context = categoryContext[row.category];
  const [first, second, third, fourth, fifth] = row.keyPoints;

  return [
    `Imagine someone preparing for a high-stakes ${row.category === "Interviews & Roleplay" ? "interview loop" : row.category === "Corporate & Professional" ? "work presentation" : "presentation"}. They know the material, but their delivery still feels uneven. Instead of trying to fix everything, they choose one target for the next rehearsal: ${toLowerPhrase(first ?? "clarity")}.`,
    `On the first pass, they notice where the message drifts. On the second pass, they tighten ${toLowerPhrase(second ?? "structure")} and make the transition into ${toLowerPhrase(third ?? "the next point")} more deliberate. By the third run, the talk feels easier to follow because the audience no longer has to work to understand the point.`,
    `That is the real pattern behind most improvement. Better speaking usually comes from reducing friction for the listener, not from adding more flair for the speaker. ${context.angle}`,
  ];
}

function buildMistakes(row: BlogIdeaRow): string[] {
  const [first, second, third] = row.keyPoints;
  return [
    `Trying to improve ${toLowerPhrase(first ?? "everything at once")} instead of isolating one visible behavior per practice session.`,
    `Assuming more content will solve the problem when the real issue is usually ${toLowerPhrase(second ?? "clarity")} or pacing.`,
    `Practicing silently in your head instead of testing whether ${toLowerPhrase(third ?? "the message")} actually sounds clear out loud.`,
  ];
}

function buildSections(row: BlogIdeaRow, optimized?: OptimizedIdeaMeta): BlogSection[] {
  const context = categoryContext[row.category];
  const [first, second, third, fourth, fifth] = row.keyPoints;
  const structure = optimized?.structure ?? row.structure;
  const stepTitle = optimized?.intent.includes("comparison")
    ? "Decision criteria"
    : "A step-by-step way to approach it";
  const exampleTitle = optimized?.intent.includes("comparison")
    ? "A practical way to choose"
    : "What this looks like in practice";

  return [
    {
      id: "quick-answer",
      title: toTitleCase(structure[0] ?? "Quick answer"),
      paragraphs: [
        buildQuickAnswer(row),
      ],
    },
    {
      id: "why-it-matters",
      title: toTitleCase(structure[1] ?? "Why it matters"),
      paragraphs: [
        `${row.title} matters because audiences do not grade you on effort. They react to what feels clear, confident, and easy to follow in the moment. ${context.angle}`,
        `This is especially relevant for ${context.audience.toLowerCase()} If the listener has to work hard to decode your point, even strong ideas can sound weaker than they really are.`,
      ],
    },
    {
      id: "step-by-step",
      title: stepTitle,
      paragraphs: [
        `Start by defining the one outcome you want from the audience. Then shape your delivery around the few moves that make that outcome easier to reach. For this topic, the highest-leverage areas are usually ${humanList(
          row.keyPoints.slice(0, 3).map((item) => item.toLowerCase()),
        )}.`,
        `A simple rhythm works better than an elaborate routine. Rehearse a short version, notice where the message gets muddy, and then tighten the talk around ${toLowerPhrase(second ?? "the clearest version of the point")}. If you cannot explain the idea simply out loud, adding more polish will not save it.`,
        `The goal is not to sound impressive. The goal is to make the listener feel oriented. That often means clearer openings, fewer detours, more deliberate pauses, and stronger transitions into ${toLowerPhrase(fourth ?? "the next idea")}.`,
      ],
      bullets: optimized?.intent.includes("comparison")
        ? [
            `Choose the simpler path when it improves ${toLowerPhrase(first ?? "clarity")} for the audience.`,
            `Choose the more tailored path when the context demands ${toLowerPhrase(second ?? "specificity")} or brand fit.`,
            `Test the decision by rehearsing the same message both ways and comparing which version lands faster.`,
          ]
        : undefined,
    },
    {
      id: "example",
      title: exampleTitle,
      paragraphs: buildExample(row),
    },
    {
      id: "common-mistakes",
      title: toTitleCase(structure[4] ?? "Common mistakes"),
      paragraphs: [
        `Most people stall because they jump from tactic to tactic without sticking with one clear approach long enough to learn from it. Improvement comes faster when you remove noise, sharpen the same core message, and compare versions honestly.`,
      ],
      bullets: buildMistakes(row),
    },
    {
      id: "bottom-line",
      title: toTitleCase(structure[5] ?? structure[3] ?? "Bottom line"),
      paragraphs: [
        `${row.title} improves when you keep the process simple: define the point, rehearse it out loud, and adjust based on what the listener would actually experience. If you only change one thing, make it your consistency around ${toLowerPhrase(fifth ?? "the highest-leverage habit")} instead of chasing more complexity.`,
        `If you want a more structured way to practice this skill, this is where PresentPro can help. ${optimized?.presentProAngle ?? "Use the product as a guided practice tool after the core message is already clear."}`,
      ],
    },
  ];
}

function buildFaq(row: BlogIdeaRow): BlogFaq[] {
  return [
    {
      question: `What is the fastest way to improve ${row.title.toLowerCase()}?`,
      answer:
        "Start by narrowing the skill into one observable behavior, rehearse it in short sessions, and review one recording before you change anything else.",
    },
    {
      question: `Who should use this ${row.category.toLowerCase()} guide?`,
      answer: categoryContext[row.category].audience,
    },
    {
      question: `What should I practice first for ${row.title.toLowerCase()}?`,
      answer: `Start with ${toLowerPhrase(row.keyPoints[0] ?? "the clearest visible behavior")} before you worry about polish. One focused improvement is easier to measure than five broad goals.`,
    },
  ];
}

function estimateReadingTime(row: BlogIdeaRow): string {
  const wordCount =
    row.title.split(/\s+/).length +
    row.keyPoints.join(" ").split(/\s+/).length * 22 +
    row.structure.join(" ").split(/\s+/).length * 10;
  return `${Math.max(4, Math.round(wordCount / 180))} min read`;
}

function buildPosts(): BlogPost[] {
  const ideas = parseIdeasTable();
  const optimizedIdeas = parseOptimizedIdeasMap();
  const basePosts = ideas.map((row, index) => {
    const optimized = optimizedIdeas.get(row.title);
    const title = optimized?.title ?? row.title;
    const slug = optimized?.slug ?? slugify(title);
    const titledRow = { ...row, title };
    const publishedAt = new Date(BLOG_BASE_DATE);
    publishedAt.setDate(publishedAt.getDate() + index * 2);

    return {
      slug,
      title,
      category: row.category,
      categorySlug: slugify(row.category),
      priority: row.priority,
      publishedAt: publishedAt.toISOString(),
      description: buildDescription(titledRow),
      excerpt: buildExcerpt(titledRow),
      eyebrow: `${row.category} Guide`,
      readingTime: estimateReadingTime(row),
      keyPoints: row.keyPoints,
      structure: row.structure,
      sections: buildSections(titledRow, optimized),
      faq: buildFaq(titledRow),
      relatedSlugs: [],
      author: {
        name: "Harshit Agrawal",
        credentials: "Founder, PresentPro",
      },
    } satisfies BlogPost;
  });

  return basePosts.map((post) => {
    const relatedSlugs = basePosts
      .filter((candidate) => candidate.slug !== post.slug)
      .sort((left, right) => {
        if (left.category === post.category && right.category !== post.category) return -1;
        if (left.category !== post.category && right.category === post.category) return 1;
        return right.priority - left.priority;
      })
      .slice(0, 3)
      .map((candidate) => candidate.slug);

    return { ...post, relatedSlugs };
  });
}

export function getAllBlogPosts(): BlogPost[] {
  memoizedPosts ??= buildPosts();
  return memoizedPosts;
}

export function getFeaturedBlogPost(): BlogPost {
  return [...getAllBlogPosts()].sort((left, right) => right.priority - left.priority)[0];
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return getAllBlogPosts().find((post) => post.slug === slug);
}

export function getRelatedPosts(post: BlogPost): BlogPost[] {
  return post.relatedSlugs
    .map((slug) => getBlogPostBySlug(slug))
    .filter((value): value is BlogPost => Boolean(value));
}

export function getBlogCategories(): BlogCategorySummary[] {
  const posts = getAllBlogPosts();
  const groups = new Map<string, BlogPost[]>();

  for (const post of posts) {
    const existing = groups.get(post.category) ?? [];
    existing.push(post);
    groups.set(post.category, existing);
  }

  return [...groups.entries()]
    .map(([name, entries]) => ({
      name,
      slug: slugify(name),
      description: categoryContext[name]?.description ?? "Presentation guidance for a focused topic area.",
      audience: categoryContext[name]?.audience ?? "Presenters building stronger communication habits.",
      count: entries.length,
      topPostSlugs: [...entries]
        .sort((left, right) => right.priority - left.priority)
        .slice(0, 3)
        .map((entry) => entry.slug),
    }))
    .sort((left, right) => right.count - left.count);
}

export function getTopBlogPosts(limit = 6): BlogPost[] {
  return [...getAllBlogPosts()].sort((left, right) => right.priority - left.priority).slice(0, limit);
}
