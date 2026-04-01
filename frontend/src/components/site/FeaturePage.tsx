import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import goodDemoGif from "../../../assets/gooddemo1.gif";
import type { FeaturePageContent } from "@/lib/content/featurePages";
import styles from "./FeaturePage.module.css";

type FeaturePageProps = {
  content: FeaturePageContent;
};

export function FeaturePage({ content }: FeaturePageProps) {
  const showFeedbackDemo = content.slug === "in-depth-feedback";
  const showDrillsDemo = content.slug === "real-world-drills";
  const showImprovementDemo = content.slug === "improvement-plans";
  const heroVideoSrc = showDrillsDemo
    ? "/feature-demos/goodvideo2.webm"
    : showImprovementDemo
      ? "/feature-demos/goodvideo3.webm"
      : null;

  return (
    <main>
      <section className={styles.hero} aria-labelledby={`${content.slug}-title`}>
        <div className="pp-container">
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>{content.eyebrow}</p>
              <h1 id={`${content.slug}-title`} className={styles.title}>
                {content.title}
              </h1>
              <p className={styles.description}>{content.description}</p>
              <div className={styles.heroActions}>
                <ButtonLink href={content.ctaHref} size="lg" className={styles.primaryCta}>
                  {content.ctaLabel}
                </ButtonLink>
              </div>
            </div>

            <aside className={styles.heroPanel} aria-label={content.heroPanelTitle}>
              <div className={styles.panelHeader}>
                <p className={styles.panelEyebrow}>Feature overview</p>
                <h2 className={styles.panelTitle}>{content.heroPanelTitle}</h2>
                {content.heroPanelSummary ? (
                  <p className={styles.panelSummary}>{content.heroPanelSummary}</p>
                ) : null}
              </div>

              {showFeedbackDemo || showDrillsDemo || showImprovementDemo ? (
                <div className={styles.heroMediaFrame}>
                  {showFeedbackDemo ? (
                    <Image
                      src={goodDemoGif}
                      alt="PresentPro feedback demo"
                      className={styles.heroMedia}
                      unoptimized
                      priority
                    />
                  ) : (
                    <video
                      className={styles.heroMedia}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                    >
                      <source
                        src={heroVideoSrc ?? undefined}
                        type="video/webm"
                      />
                    </video>
                  )}
                </div>
              ) : (
                <div className={styles.heroHighlights}>
                  {content.heroHighlights.map((item) => (
                    <div key={item.label} className={styles.highlightCard}>
                      <div className={styles.highlightTop}>
                        <span className={styles.highlightLabel}>{item.label}</span>
                        <span className={styles.highlightValue}>{item.value}</span>
                      </div>
                      <p className={styles.highlightNote}>{item.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>

      {content.proofItems.length > 0 ? (
        <section className={styles.proofBand} aria-label={`${content.navLabel} proof points`}>
          <div className="pp-container">
            <div className={styles.proofGrid}>
              {content.proofItems.map((item) => (
                <article key={item.value} className={styles.proofCard}>
                  <p className={styles.proofValue}>{item.value}</p>
                  <p className={styles.proofLabel}>{item.label}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className={styles.howItWorks} aria-labelledby={`${content.slug}-how-title`}>
        <div className="pp-container">
          <div className={styles.sectionHeader}>
            <p className={styles.sectionEyebrow}>How It Works</p>
            <h2 id={`${content.slug}-how-title`} className={styles.sectionTitle}>
              {content.howItWorksTitle}
            </h2>
          </div>

          <div className={styles.stepsGrid}>
            {content.howItWorks.map((step) => (
              <article key={step.step} className={styles.stepCard}>
                <p className={styles.stepNumber}>{step.step}</p>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepBody}>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {content.knowledgeSection ? (
        <section className={styles.knowledge} aria-labelledby={`${content.slug}-knowledge-title`}>
          <div className="pp-container">
            <div className={styles.knowledgeShell}>
              <div className={styles.knowledgeCopy}>
                <p className={styles.sectionEyebrow}>{content.knowledgeSection.eyebrow}</p>
                <h2 id={`${content.slug}-knowledge-title`} className={styles.knowledgeTitle}>
                  {content.knowledgeSection.title}
                </h2>
              </div>

              <div className={styles.knowledgeCards}>
                {content.knowledgeSection.cards.map((card, index) => (
                  <article
                    key={card.title}
                    className={styles.knowledgeCard}
                    style={{ ["--card-delay" as string]: `${index * 90}ms` }}
                  >
                    <p className={styles.knowledgeLabel}>{card.label}</p>
                    <h3 className={styles.knowledgeCardTitle}>{card.title}</h3>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {content.sections.length > 0 ? (
        <section className={styles.sections} aria-label={`${content.navLabel} details`}>
          <div className="pp-container">
            {content.sections.map((section, index) => (
              <div
                key={section.title}
                className={`${styles.featureSection} ${index % 2 === 1 ? styles.featureSectionReverse : ""}`}
              >
                <div className={styles.sectionCopy}>
                  <p className={styles.sectionEyebrow}>{section.eyebrow}</p>
                  <h2 className={styles.sectionTitle}>{section.title}</h2>
                  <p className={styles.sectionBody}>{section.body}</p>
                  <ul className={styles.bulletList}>
                    {section.bulletPoints.map((point) => (
                      <li key={point} className={styles.bulletItem}>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>

                <aside className={styles.visualCard} aria-label={section.visualTitle}>
                  <p className={styles.visualEyebrow}>{section.visualTitle}</p>
                  <div className={styles.visualStack}>
                    {section.visualItems.map((item, itemIndex) => (
                      <div key={item} className={styles.visualItem}>
                        <span className={styles.visualIndex}>{`0${itemIndex + 1}`}</span>
                        <span className={styles.visualText}>{item}</span>
                      </div>
                    ))}
                  </div>
                </aside>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className={styles.bottomCta} aria-labelledby={`${content.slug}-cta-title`}>
        <div className="pp-container">
          <div className={styles.bottomCtaCard}>
            <div className={styles.bottomCtaCopy}>
              <p className={styles.sectionEyebrow}>Start Practicing</p>
              <h2 id={`${content.slug}-cta-title`} className={styles.bottomCtaTitle}>
                {content.bottomCtaTitle}
              </h2>
              <p className={styles.bottomCtaBody}>{content.bottomCtaBody}</p>
            </div>

            <div className={styles.bottomCtaAction}>
              <p className={styles.bottomCtaPrompt}>Start a focused rep now</p>
              <ButtonLink href={content.ctaHref} size="lg" className={styles.bottomCtaButton}>
                {content.ctaLabel}
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {content.faqItems?.length ? (
        <section className={styles.faq} aria-labelledby={`${content.slug}-faq-title`}>
          <div className="pp-container">
            <div className={styles.faqHeader}>
              <p className={styles.sectionEyebrow}>FAQ</p>
              <h2 id={`${content.slug}-faq-title`} className={styles.faqTitle}>
                Questions people ask before they try it.
              </h2>
            </div>

            <div className={styles.faqItems}>
              {content.faqItems.map((item) => (
                <details key={item.question} className={styles.faqItem}>
                  <summary className={styles.faqQuestion}>{item.question}</summary>
                  <p className={styles.faqAnswer}>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
