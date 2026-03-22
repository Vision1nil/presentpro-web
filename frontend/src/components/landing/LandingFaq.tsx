import type { FaqItem } from "@/lib/seo/schema";
import styles from "./LandingFaq.module.css";

export const landingFaqItems: FaqItem[] = [
  {
    question: "What is PresentPro?",
    answer:
      "PresentPro is a speaking practice app for presentations, interviews, demos, and recorded responses. It helps you organize your thoughts, tighten your talking points, and practice with more structure.",
  },
  {
    question: "What can I practice with PresentPro?",
    answer:
      "You can practice presentations, interviews, demos, DECA-style drills, and custom speaking scenarios. The goal is to keep your thoughts clear and well articulated before the big moment arrives.",
  },
  {
    question: "How does PresentPro help me stop rambling?",
    answer:
      "PresentPro helps you spot where your answers drift, where your structure gets loose, and where your point takes too long to land. That makes it easier to articulate ideas clearly and stay focused under pressure.",
  },
  {
    question: "How is this different than using ChatGPT?",
    answer:
      "PresentPro is built specifically for speaking practice, not general-purpose chatting. It pulls from a large base of specialized data across different sectors, plus 200+ scenarios, so the feedback is more useful for the exact kind of presentation, interview, or scenario you are practicing. It is also a much better way to practice, with structured reps and targeted feedback that help you improve how you actually speak.",
  },
  {
    question: "Is PresentPro available now?",
    answer:
      "Yes. You can start with a free demo account to try a shortened DECA or interview flow, then upgrade for the full experience.",
  },
];

export function LandingFaq() {
  return (
    <section className={styles.section} aria-labelledby="landing-faq-title">
      <div className="pp-container">
        <div className={styles.header}>
          <p className={styles.kicker}>FAQ</p>
          <h2 id="landing-faq-title" className={styles.title}>
            Straight answers before you join
          </h2>
          <p className={styles.subtitle}>
            A quick overview of how PresentPro works, what you can practice, and why the product is built around clarity.
          </p>
        </div>

        <div className={styles.items}>
          {landingFaqItems.map((item) => (
            <details key={item.question} className={styles.item}>
              <summary className={styles.question}>{item.question}</summary>
              <p className={styles.answer}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
