import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import {
  privacyIntro,
  privacyLastUpdated,
  privacySections,
} from "@/lib/content/legal";
import { createPageMetadata } from "@/lib/seo/metadata";
import styles from "../legal.module.css";

export const metadata = createPageMetadata({
  title: "Privacy Policy",
  description:
    "Read how PresentPro handles account data, billing records, uploads, analytics, and third-party processing.",
  path: "/privacy",
});

export default function PrivacyPage() {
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
              <h1 className={styles.title}>Privacy Policy</h1>
              <p className={styles.subtitle}>{privacyIntro}</p>
              <p className={styles.updated}>Last updated: {privacyLastUpdated}</p>
            </div>
          </section>

          <div className={styles.layout}>
            <aside className={styles.sidebar} aria-label="Privacy sections">
              <nav className={styles.nav}>
                {privacySections.map((section) => (
                  <a key={section.id} href={`#${section.id}`} className={styles.navLink}>
                    {section.title}
                  </a>
                ))}
              </nav>
            </aside>

            <article className={styles.article}>
              {privacySections.map((section) => (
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
