"use client";

import Image from "next/image";
import styles from "./LandingWhyPresentPro.module.css";
import whyPresentProMock from "../../../assets/Screenshot 2026-03-09 at 2.53.26 PM.png";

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
                <Image
                  src={whyPresentProMock}
                  alt="PresentPro feedback workspace shown in a tilted interface preview"
                  className={styles.visualImage}
                  sizes="(max-width: 900px) calc(100vw - 40px), 1100px"
                />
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
