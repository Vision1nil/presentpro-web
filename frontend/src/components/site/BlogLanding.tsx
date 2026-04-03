import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import type { BlogCategorySummary, BlogPost } from "@/lib/content/blog";
import styles from "./BlogLanding.module.css";

type BlogLandingProps = {
  featuredPost: BlogPost;
  posts: BlogPost[];
  categories: BlogCategorySummary[];
};

export function BlogLanding({ featuredPost, posts, categories }: BlogLandingProps) {
  const featuredCategories = categories.slice(0, 4);

  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className="pp-container">
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>The PresentPro Blog</p>
              <h1 className={styles.title}>Speaking systems, slide strategy, and practice guides that compound.</h1>
              <p className={styles.description}>
                A growing library of presentation, interview, DECA, and communication content built
                to help PresentPro rank for the exact topics serious speakers are searching for.
              </p>
              <div className={styles.heroActions}>
                <ButtonLink href={`/blog/${featuredPost.slug}`} size="lg" className={styles.greenButton}>
                  Read featured guide
                </ButtonLink>
                <ButtonLink href="/signup" variant="secondary" size="lg">
                  Start practicing
                </ButtonLink>
              </div>
            </div>

            <aside className={styles.heroPanel}>
              <p className={styles.panelEyebrow}>Featured</p>
              <Link href={`/blog/${featuredPost.slug}`} className={styles.featuredCard}>
                <p className={styles.featuredMeta}>
                  <span>{featuredPost.category}</span>
                  <span>{featuredPost.readingTime}</span>
                </p>
                <h2 className={styles.featuredTitle}>{featuredPost.title}</h2>
                <p className={styles.featuredExcerpt}>{featuredPost.excerpt}</p>
                <div className={styles.featuredPoints}>
                  {featuredPost.keyPoints.slice(0, 3).map((point) => (
                    <span key={point} className={styles.featuredPoint}>
                      {point}
                    </span>
                  ))}
                </div>
              </Link>
            </aside>
          </div>
        </div>
      </section>

      <section className={styles.categories} aria-labelledby="blog-categories-title">
        <div className="pp-container">
          <div className={styles.sectionHeader}>
            <p className={styles.sectionEyebrow}>CATEGORY</p>
            <h2 id="blog-categories-title" className={styles.sectionTitle}>
              Topics:
            </h2>
          </div>

          <div className={styles.categoryGrid}>
            {featuredCategories.map((category) => (
              <a key={category.slug} href={`#${category.slug}`} className={styles.categoryCard}>
                <p className={styles.categoryCount}>{category.count} posts</p>
                <h3 className={styles.categoryTitle}>{category.name}</h3>
                <p className={styles.categoryDescription}>{category.description}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.posts} aria-labelledby="all-posts-title">
        <div className="pp-container">
          <h2 id="all-posts-title" className={styles.srOnly}>
            All posts
          </h2>

          {categories.map((category) => {
            const categoryPosts = posts.filter((post) => post.category === category.name);

            return (
              <section key={category.slug} id={category.slug} className={styles.categorySection}>
                <div className={styles.categorySectionHeader}>
                  <div>
                    <p className={styles.sectionKicker}>{category.audience}</p>
                    <h3 className={styles.categorySectionTitle}>{category.name}</h3>
                  </div>
                  <p className={styles.categorySectionSummary}>{category.description}</p>
                </div>

                <div className={styles.postGrid}>
                  {categoryPosts.map((post) => (
                    <Link key={post.slug} href={`/blog/${post.slug}`} className={styles.postCard}>
                      <p className={styles.postMeta}>
                        <span>P{post.priority}</span>
                        <span>{post.readingTime}</span>
                      </p>
                      <h4 className={styles.postTitle}>{post.title}</h4>
                      <p className={styles.postExcerpt}>{post.excerpt}</p>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </section>
    </main>
  );
}
