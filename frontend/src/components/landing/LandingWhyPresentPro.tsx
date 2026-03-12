"use client";

import styles from "./LandingWhyPresentPro.module.css";

const benefits = [
  {
    title: "Practice without needing a partner",
    description:
      "Get useful feedback anytime, even when no coach, advisor, or teammate is available."
  },
  {
    title: "Feedback beyond delivery",
    description:
      "Improve structure, supporting detail, and clarity, not just pacing and filler words."
  },
  {
    title: "Built for real speaking scenarios",
    description:
      "Practice DECA roleplays, interviews, presentations, and custom drills in one place."
  }
];

export function LandingWhyPresentPro() {
  return (
    <section
      id="improvement-plan"
      className={styles.section}
      aria-label="Why PresentPro"
    >
      <div className="pp-container">
        <div className={styles.header}>
          <p className={styles.eyebrow}>Why PresentPro</p>
          <h2 className={styles.title}>Practice smarter than just recording yourself</h2>
          <p className={styles.lede}>
            PresentPro shows what is weak in your response, helps you improve without
            needing another person, and keeps your prep in one place.
          </p>
        </div>

        <div className={styles.composition}>
          <div className={styles.visualSection}>
            <div className={styles.visualFrame}>
              <div className={styles.visualBackdrop} aria-hidden />
              <div className={styles.visualTilt}>
                <div className={styles.embedShell}>
                  <iframe
                    src="https://demo.arcade.software/Qsz9W3wIRcbLEV5iBIro?embed&embed_mobile=tab&embed_desktop=inline&show_copy_link=true"
                    title="Practice and Analyze Job Interview Answers With AI Feedback"
                    className={styles.embedFrame}
                    loading="lazy"
                    frameBorder="0"
                    allow="clipboard-write"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={styles.benefits}>
            {benefits.map((benefit) => (
              <article key={benefit.title} className={styles.benefitCard}>
                <h3 className={styles.benefitTitle}>{benefit.title}</h3>
                <p className={styles.benefitBody}>{benefit.description}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
