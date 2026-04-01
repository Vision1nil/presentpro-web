import Link from "next/link";
import styles from "./LandingFeatures.module.css";

type Pillar = {
  eyebrow: string;
  proof: string;
  proofLabel: string;
  title: string;
  description: string;
  details: Array<{ label: string; value: string }>;
  ctaLabel: string;
  href: string;
};

const pillars = [
  {
    eyebrow: "Practice",
    proof: "300+",
    proofLabel: "ready-to-run drills",
    title: "Open the exact scenario you need and start rehearsing.",
    description:
      "Practice interviews, DECA prompts, demos, and presentations with formats built for real speaking situations.",
    details: [
      { label: "Library", value: "Role-specific and competition-ready practice formats" },
      { label: "Setup", value: "Custom prompts for your topic, audience, and stakes" },
    ],
    ctaLabel: "Start practicing",
    href: "/features/real-world-drills",
  },
  {
    eyebrow: "Improve",
    proof: "Deeper",
    proofLabel: "coaching",
    title: "Go beyond a basic post-session diagnostic.",
    description:
      "Dig into weak points through conversation, get guidance shaped by your scenario, and generate fresh real-world questions when you need more reps.",
    details: [
      {
        label: "Conversation",
        value: "Ask follow-up questions and work through weak spots in more detail",
      },
      { label: "Question Gen", value: "Generate new realistic prompts when you need fresh reps" },
    ],
    ctaLabel: "Keep improving",
    href: "/features/in-depth-feedback",
  },
  {
    eyebrow: "Track",
    proof: "Visible",
    proofLabel: "progress",
    title: "See what is improving across sessions and what still shows up.",
    description:
      "Review how clarity, pacing, structure, and consistency change over time so progress feels measurable instead of vague.",
    details: [
      { label: "Review", value: "Playback and session history in one clean workflow" },
      {
        label: "Improvement Plan",
        value: "Built from your last 5 sessions to highlight the biggest issues to fix next",
      },
    ],
    ctaLabel: "See progress",
    href: "/features/improvement-plans",
  },
] satisfies Pillar[];

export function LandingFeatures() {
  return (
    <section id="features" className={styles.section} aria-labelledby="landing-features-title">
      <div className="absolute left-0 right-0 top-0 skeleton-line opacity-70" aria-hidden />

      <div className="pp-container">
        <div className={styles.header}>
          <p className={styles.kicker}>Features</p>
          <h2 id="landing-features-title" className={styles.title}>
            One clear practice system, shown in full.
          </h2>
        </div>

        <div className={styles.grid}>
          {pillars.map((pillar) => (
            <article key={pillar.eyebrow} className={styles.feature}>
              <div className={styles.featureInner}>
                <div className={styles.featureTop}>
                  <div className={styles.eyebrow}>{pillar.eyebrow}</div>
                  <div className={styles.proof}>{pillar.proof}</div>
                  <div className={styles.proofLabel}>{pillar.proofLabel}</div>
                </div>

                <div className={styles.featureBody}>
                  <h3 className={styles.featureTitle}>{pillar.title}</h3>
                  <p className={styles.featureDescription}>{pillar.description}</p>

                  <dl className={styles.detailList}>
                    {pillar.details.map((detail) => (
                      <div key={detail.label} className={styles.detailRow}>
                        <dt className={styles.detailLabel}>{detail.label}</dt>
                        <dd className={styles.detailValue}>{detail.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <Link href={pillar.href} className={styles.cta}>
                  {pillar.ctaLabel}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className={styles.bottomLine} aria-hidden />
      <div className="absolute left-0 right-0 bottom-0 skeleton-line opacity-70" aria-hidden />
    </section>
  );
}
