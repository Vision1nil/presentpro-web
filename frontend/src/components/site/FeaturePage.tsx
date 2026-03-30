import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import type { FeaturePageContent } from "@/lib/content/featurePages";
import styles from "./FeaturePage.module.css";

type FeaturePageProps = {
  content: FeaturePageContent;
  siblingPages: Array<{
    slug: string;
    navLabel: string;
    description: string;
  }>;
};

export function FeaturePage({ content, siblingPages }: FeaturePageProps) {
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
                <p className={styles.panelSummary}>{content.heroPanelSummary}</p>
              </div>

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
              A simple loop that keeps the next rep more focused than the last one.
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

      <section className={styles.siblings} aria-labelledby={`${content.slug}-siblings-title`}>
        <div className="pp-container">
          <div className={styles.sectionHeader}>
            <p className={styles.sectionEyebrow}>Explore More</p>
            <h2 id={`${content.slug}-siblings-title`} className={styles.sectionTitle}>
              The rest of the PresentPro feature set.
            </h2>
          </div>

          <div className={styles.siblingGrid}>
            {siblingPages.map((page) => (
              <Link key={page.slug} href={`/features/${page.slug}`} className={styles.siblingCard}>
                <p className={styles.siblingTitle}>{page.navLabel}</p>
                <p className={styles.siblingBody}>{page.description}</p>
                <span className={styles.siblingLink}>View feature</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.bottomCta} aria-labelledby={`${content.slug}-cta-title`}>
        <div className="pp-container">
          <div className={styles.bottomCtaCard}>
            <div>
              <p className={styles.sectionEyebrow}>Start Practicing</p>
              <h2 id={`${content.slug}-cta-title`} className={styles.bottomCtaTitle}>
                {content.bottomCtaTitle}
              </h2>
              <p className={styles.bottomCtaBody}>{content.bottomCtaBody}</p>
            </div>

            <ButtonLink href={content.ctaHref} size="lg">
              {content.ctaLabel}
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}
