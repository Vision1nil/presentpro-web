import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getAllBlogPosts } from "@/lib/content/blog";
import { createArticleSchema } from "@/lib/seo/schema";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const blogArticleSource = readSource("src/components/site/BlogArticle.tsx");
const blogLandingSource = readSource("src/components/site/BlogLanding.tsx");
const sitemapSource = readSource("src/app/sitemap.ts");
const blogArticlePageSource = readSource("src/app/blog/[slug]/page.tsx");
const blogContentSource = readSource("src/lib/content/blog.ts");

test("blog article hero does not expose internal priority labels", () => {
  assert.doesNotMatch(blogArticleSource, /Priority \{post\.priority\}/);
  assert.match(blogArticleSource, /<span>\{post\.category\}<\/span>/);
  assert.match(blogArticleSource, /<span>\{post\.readingTime\}<\/span>/);
});

test("blog landing cards do not expose internal priority scores", () => {
  assert.doesNotMatch(blogLandingSource, /P\{post\.priority\}/);
  assert.match(blogLandingSource, /<span>\{post\.category\}<\/span>/);
  assert.match(blogLandingSource, /<span>\{post\.readingTime\}<\/span>/);
});

test("sitemap uses a fixed lastModified date for committed static content", () => {
  assert.match(sitemapSource, /const lastModified = new Date\("2026-04-03"\);/);
  assert.doesNotMatch(sitemapSource, /const lastModified = new Date\(\);/);
});

test("article schema includes publication dates when provided", () => {
  const schema = createArticleSchema({
    headline: "Test article",
    description: "Schema smoke test",
    path: "/blog/test-article",
    category: "Presentation Skills",
    datePublished: "2026-04-03T00:00:00.000Z",
  });

  assert.equal(schema.datePublished, "2026-04-03T00:00:00.000Z");
});

test("blog article pages pass publish dates into article schema", () => {
  assert.match(blogArticlePageSource, /datePublished: post\.publishedAt/);
});

test("generated blog posts expose a stable publishedAt timestamp", () => {
  const posts = getAllBlogPosts();

  assert.equal(posts[0]?.publishedAt, "2026-04-03T00:00:00.000Z");
  assert.ok(posts.every((post) => post.publishedAt === "2026-04-03T00:00:00.000Z"));
});

test("blog landing hero copy speaks to reader value instead of SEO intent", () => {
  assert.doesNotMatch(blogLandingSource, /help PresentPro rank for the exact topics serious speakers are searching for/);
  assert.match(
    blogLandingSource,
    /A growing library of presentation, interview, DECA, and communication guides for\s+speakers who want clearer messaging, stronger delivery, and more useful practice\./,
  );
});

test("blog ideas fallback guard is resilient and points to malformed table rows", () => {
  assert.match(blogContentSource, /if \(rows\.length < 100\)/);
  assert.doesNotMatch(blogContentSource, /if \(rows\.length === 99\)/);
  assert.match(blogContentSource, /malformed tab-delimited rows/);
});
