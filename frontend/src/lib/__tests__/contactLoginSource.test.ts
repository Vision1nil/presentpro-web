import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const loginPageSource = readSource("src/app/login/page.tsx");
const contactPageShellSource = readSource("src/app/contact/page.tsx");
const contactPageSource = readSource("src/app/contact/ContactPageClient.tsx");
const contactStylesSource = readSource("src/app/contact/contact.module.css");

test("login page uses the original shared auth shell with the animated grid backdrop", () => {
  assert.match(loginPageSource, /AnimatedGridPattern/);
  assert.match(loginPageSource, /Welcome back/);
});

test("contact page sets a warmer service-oriented expectation with reply guidance", () => {
  assert.match(contactPageSource, /We usually reply within 3-5 business days/);
  assert.match(contactPageSource, /Feedback, billing question, bug report, or partnership note/);
  assert.match(contactPageSource, /Need an answer\?/);
  assert.match(contactPageSource, /We love to connect\. Anything is welcome\./);
  assert.match(contactPageSource, /What to expect/);
});

test("contact page uses a split service layout instead of a single generic centered panel", () => {
  assert.match(contactStylesSource, /\.layout\s*\{/);
  assert.match(contactStylesSource, /\.servicePanel\s*\{/);
  assert.match(contactStylesSource, /\.formPanel\s*\{/);
});

test("contact page can preselect a topic from the query string", () => {
  assert.match(contactPageSource, /useSearchParams/);
  assert.match(contactPageSource, /searchParams\.get\('topic'\)/);
  assert.match(contactPageSource, /isContactTopic/);
});

test("contact page wraps the search-param client reader in Suspense", () => {
  assert.match(contactPageShellSource, /Suspense/);
  assert.match(contactPageShellSource, /<ContactPageClient \/>/);
});
