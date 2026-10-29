"use client";

import styles from "./LandingWhyPresentPro.module.css";

export function LandingWhyPresentPro() {
  return (
    <section
      id="improvement-plan"
      className={styles.section}
      aria-label="Why PresentPro"
    >
      <div className="pp-container">
        <div id="demo" className={styles.header}>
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
        </div>
      </div>
    </section>
  );
}
