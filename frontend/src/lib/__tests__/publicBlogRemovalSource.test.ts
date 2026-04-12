import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const topbarSource = readSource("src/components/site/Topbar.tsx");
const footerSource = readSource("src/components/site/Footer.tsx");
const sitemapSource = readSource("src/app/sitemap.ts");
const robotsSource = readSource("src/app/robots.ts");
const blogLandingPath = resolve(process.cwd(), "src/app/blog/page.tsx");
const blogArticlePath = resolve(process.cwd(), "src/app/blog/[slug]/page.tsx");

test("public website no longer exposes blog navigation or crawl hints", () => {
  assert.doesNotMatch(topbarSource, /href: "\/blog"/);
  assert.doesNotMatch(footerSource, /href="\/blog"/);
  assert.doesNotMatch(sitemapSource, /\/blog/);
  assert.doesNotMatch(robotsSource, /\/blog/);
});

test("public blog routes are removed from the app router", () => {
  assert.equal(existsSync(blogLandingPath), false);
  assert.equal(existsSync(blogArticlePath), false);
});
