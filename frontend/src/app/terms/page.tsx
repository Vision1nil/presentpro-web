import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { legalIntro, legalLastUpdated, legalSections } from "@/lib/content/legal";
import { createPageMetadata } from "@/lib/seo/metadata";
import styles from "../legal.module.css";

export const metadata = createPageMetadata({
  title: "Terms and Conditions",
  description:
    "Read PresentPro's terms and conditions, including billing, acceptable use, account rules, content handling, and service limitations.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <section className={styles.hero}>
            <div className={styles.heroCopy}>
              <p className={styles.kicker}>Legal</p>
              <h1 className={styles.title}>Terms and Conditions</h1>
              <p className={styles.subtitle}>{legalIntro}</p>
              <p className={styles.updated}>Last updated: {legalLastUpdated}</p>
            </div>
          </section>

          <div className={styles.layout}>
            <aside className={styles.sidebar} aria-label="Terms sections">
              <nav className={styles.nav}>
                {legalSections.map((section) => (
                  <a key={section.id} href={`#${section.id}`} className={styles.navLink}>
                    {section.title}
                  </a>
                ))}
              </nav>
            </aside>

            <article className={styles.article}>
              {legalSections.map((section) => (
                <section key={section.id} id={section.id} className={styles.section}>
                  <h2 className={styles.sectionTitle}>{section.title}</h2>
                  <div className={styles.sectionBody}>
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph} className={styles.p}>
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </section>
              ))}
            </article>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
