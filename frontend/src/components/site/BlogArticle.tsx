import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import type { BlogPost } from "@/lib/content/blog";
import styles from "./BlogArticle.module.css";

type BlogArticleProps = {
  post: BlogPost;
  relatedPosts: BlogPost[];
};

export function BlogArticle({ post, relatedPosts }: BlogArticleProps) {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className="pp-container">
          <div className={styles.heroInner}>
            <p className={styles.eyebrow}>{post.eyebrow}</p>
            <h1 className={styles.title}>{post.title}</h1>
            <p className={styles.description}>{post.description}</p>
            <div className={styles.meta}>
              <span>{post.category}</span>
              <span>{post.readingTime}</span>
              <span>
                By {post.author.name}
                {post.author.credentials && (
                  <span className={styles.credentials}> · {post.author.credentials}</span>
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.articleShell}>
        <div className="pp-container">
          <div className={styles.grid}>
            <aside className={styles.sidebar}>
              <div className={styles.sidebarCard}>
                <p className={styles.sidebarLabel}>Table of Contents</p>
                <nav aria-label="Table of contents">
                  <ul className={styles.tocList}>
                    {post.sections.map((section) => (
                      <li key={section.id}>
                        <a href={`#${section.id}`} className={styles.tocLink}>
                          {section.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </aside>

            <article className={styles.article}>
              {post.sections.map((section) => (
                <section key={section.id} id={section.id} className={styles.section}>
                  <h2 className={styles.sectionTitle}>{section.title}</h2>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className={styles.paragraph}>
                      {paragraph}
                    </p>
                  ))}
                  {section.bullets?.length ? (
                    <ul className={styles.bulletList}>
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className={styles.bulletItem}>
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}

              <section className={styles.faq} aria-labelledby="article-faq-title">
                <h2 id="article-faq-title" className={styles.sectionTitle}>
                  Frequently asked questions
                </h2>
                <div className={styles.faqList}>
                  {post.faq.map((item) => (
                    <details key={item.question} className={styles.faqItem}>
                      <summary className={styles.faqQuestion}>{item.question}</summary>
                      <p className={styles.faqAnswer}>{item.answer}</p>
                    </details>
                  ))}
                </div>
              </section>

              <section className={styles.cta}>
                <div className={styles.ctaCard}>
                  <div>
                    <p className={styles.sidebarLabel}>Optional next step</p>
                    <h2 className={styles.ctaTitle}>If you want more reps, turn the advice into a rehearsal loop.</h2>
                    <p className={styles.ctaBody}>
                      This article should stand on its own. If you want a structured way to
                      rehearse the same skill under pressure, PresentPro can help you practice,
                      review, and tighten the next attempt.
                    </p>
                  </div>
                  <div className={styles.ctaActions}>
                    <ButtonLink href="/signup" size="lg" className={styles.greenButton}>
                      Start practicing
                    </ButtonLink>
                    <ButtonLink href="/blog" variant="secondary" size="lg">
                      Back to blog
                    </ButtonLink>
                  </div>
                </div>
              </section>
            </article>
          </div>
        </div>
      </section>

      <section className={styles.related} aria-labelledby="related-posts-title">
        <div className="pp-container">
          <div className={styles.relatedHeader}>
            <p className={styles.sidebarLabel}>Keep Reading</p>
            <h2 id="related-posts-title" className={styles.relatedTitle}>
              More presentation guides nearby.
            </h2>
          </div>
          <div className={styles.relatedGrid}>
            {relatedPosts.map((relatedPost) => (
              <Link key={relatedPost.slug} href={`/blog/${relatedPost.slug}`} className={styles.relatedCard}>
                <p className={styles.relatedMeta}>
                  <span>{relatedPost.category}</span>
                  <span>{relatedPost.readingTime}</span>
                </p>
                <h3 className={styles.relatedCardTitle}>{relatedPost.title}</h3>
                <p className={styles.relatedCardBody}>{relatedPost.excerpt}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
