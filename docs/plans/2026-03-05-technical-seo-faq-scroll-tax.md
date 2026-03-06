# Technical SEO, Homepage FAQ, and Scroll-Tax Reduction Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add the minimum viable technical SEO foundation for the public site, add a visible homepage FAQ backed by valid schema, and reduce the landing page's first-scroll friction without redesigning the page.

**Architecture:** Keep the public-site page inventory intentionally small. Centralize SEO configuration in reusable frontend helpers, wire metadata at the app layout and key public routes, generate `robots.txt` and `sitemap.xml` from the App Router, render JSON-LD only for content visibly present on the page, and make the existing feature-scroll interaction materially shorter instead of replacing it.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, CSS Modules, Next.js Metadata API.

---

### Task 1: Lock Scope and Non-Goals

**Files:**
- Modify: `docs/plans/2026-03-05-technical-seo-faq-scroll-tax.md`
- Verify only: `frontend/src/app/page.tsx`
- Verify only: `frontend/src/app/pricing/page.tsx`

**Step 1: Verify the current public-page scope**

Run:
```bash
find frontend/src/app -maxdepth 2 -type d | sort
```
Expected: public routes are limited and there is no blog/resource cluster yet.

**Step 2: Record the locked non-goals**

Implementation notes:
- Do not add new public landing pages.
- Do not redesign the homepage layout.
- Do not add a blog in this phase.
- Do not add schema for content that is not visibly rendered.
- Do not expand public SEO work beyond homepage, pricing, and terms unless required by the Metadata API wiring.

**Step 3: Commit the plan checkpoint**

Run:
```bash
git add docs/plans/2026-03-05-technical-seo-faq-scroll-tax.md
git commit -m "docs: add technical seo faq scroll-tax plan"
```

---

### Task 2: Add Central SEO Config and URL Helpers

**Files:**
- Create: `frontend/src/lib/seo/site.ts`
- Modify: `frontend/.env.example`
- Verify only: `backend/.env.example`

**Step 1: Create a single source of truth for site URL and brand constants**

Create `frontend/src/lib/seo/site.ts` with:
- `SITE_NAME = "PresentPro"`
- `SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://presentpro.coach"`
- `SITE_DESCRIPTION`
- helper functions for `absoluteUrl(path)` and canonical path normalization

Do not read `APP_BASE_URL` from the backend. Keep frontend SEO config frontend-owned.

**Step 2: Add the public site URL env var to the frontend example**

Add to `frontend/.env.example`:
```env
NEXT_PUBLIC_SITE_URL=https://presentpro.coach
```

**Step 3: Keep backend config unchanged**

Do not create coupling from frontend metadata to backend billing env vars.

**Step 4: Verify the helper is safe in local and production contexts**

Run:
```bash
sed -n '1,120p' frontend/.env.example
```
Expected: the new env var is documented once, with the production domain as the default example.

**Step 5: Commit**

Run:
```bash
git add frontend/src/lib/seo/site.ts frontend/.env.example
git commit -m "feat: add frontend seo site config"
```

---

### Task 3: Add Reusable Metadata Builders

**Files:**
- Create: `frontend/src/lib/seo/metadata.ts`
- Modify: `frontend/src/app/layout.tsx`

**Step 1: Create a metadata builder**

Add functions that build:
- site-wide metadata defaults
- page metadata with `title`, `description`, `alternates.canonical`
- Open Graph fields
- Twitter card fields

Use the existing logo asset as the initial OG image to avoid creating new art in this phase.

**Step 2: Replace the current minimal root metadata**

Update `frontend/src/app/layout.tsx` to stop exporting:
```ts
title: "PresentPro"
description: "Privacy-first practice for confident presentations."
```

Replace it with metadata that includes:
- `metadataBase`
- title template
- stronger default description
- canonical base
- Open Graph
- Twitter
- robots defaults for indexable public pages

**Step 3: Keep layout structure unchanged**

Do not alter providers, `InstantPage`, or `SpeedInsights`.

**Step 4: Verify metadata wiring compiles**

Run:
```bash
cd frontend && npm run build
```
Expected: build succeeds and metadata typing passes.

**Step 5: Commit**

Run:
```bash
git add frontend/src/lib/seo/metadata.ts frontend/src/app/layout.tsx
git commit -m "feat: add reusable public metadata foundation"
```

---

### Task 4: Add Page-Level Metadata for Indexable Public Routes

**Files:**
- Modify: `frontend/src/app/page.tsx`
- Create: `frontend/src/app/pricing/PricingPageClient.tsx`
- Modify: `frontend/src/app/pricing/page.tsx`
- Modify: `frontend/src/app/terms/page.tsx`

**Step 1: Add homepage metadata**

Export page metadata from `frontend/src/app/page.tsx` using the new builder.

Keep the current page composition:
- `LandingHero`
- `LandingFeatures`
- `LandingImprovementPlan`
- `LandingPersonas`
- `LandingPrivacyInfinity`
- `LandingSignupCta`

**Step 2: Split pricing into server wrapper plus client component**

Move the current interactive implementation into `frontend/src/app/pricing/PricingPageClient.tsx`.

Make `frontend/src/app/pricing/page.tsx` a server component that:
- exports pricing metadata
- renders `<PricingPageClient />`

**Step 3: Add terms metadata**

Export metadata from `frontend/src/app/terms/page.tsx`.

**Step 4: Limit scope**

Do not add custom metadata to login/signup/start-signup/complete-account in this phase unless a build constraint forces it.

**Step 5: Verify the route split**

Run:
```bash
cd frontend && npm run build
```
Expected: pricing still compiles and the metadata export exists on the server wrapper, not the client component.

**Step 6: Commit**

Run:
```bash
git add frontend/src/app/page.tsx frontend/src/app/pricing/page.tsx frontend/src/app/pricing/PricingPageClient.tsx frontend/src/app/terms/page.tsx
git commit -m "feat: add page metadata for public routes"
```

---

### Task 5: Generate `robots.txt` and `sitemap.xml`

**Files:**
- Create: `frontend/src/app/robots.ts`
- Create: `frontend/src/app/sitemap.ts`
- Modify: `frontend/src/lib/seo/site.ts`

**Step 1: Create a conservative robots policy**

`frontend/src/app/robots.ts` should:
- allow crawling of indexable public pages
- reference the sitemap URL
- disallow clearly non-indexable utility/authenticated paths such as `/app`, `/checkout`, `/complete-account`, and `/logout`

Avoid over-blocking static assets.

**Step 2: Create a small sitemap**

`frontend/src/app/sitemap.ts` should list only:
- `/`
- `/pricing`
- `/terms`

Optionally include `/login` and `/signup` only if you explicitly decide they should be indexable. Default recommendation: exclude them from the sitemap in this phase.

**Step 3: Use the shared `absoluteUrl` helper**

Do not hardcode duplicate domain strings across route files.

**Step 4: Verify output locally**

Run:
```bash
cd frontend && npm run dev
```

Then verify:
```bash
curl -s http://localhost:3000/robots.txt
curl -s http://localhost:3000/sitemap.xml
```
Expected:
- `robots.txt` contains a `Sitemap:` line
- `sitemap.xml` contains the three intended public URLs

**Step 5: Commit**

Run:
```bash
git add frontend/src/app/robots.ts frontend/src/app/sitemap.ts frontend/src/lib/seo/site.ts
git commit -m "feat: add robots and sitemap routes"
```

---

### Task 6: Add JSON-LD Helpers for Visible, Valid Schema

**Files:**
- Create: `frontend/src/lib/seo/schema.ts`
- Create: `frontend/src/components/site/JsonLd.tsx`
- Modify: `frontend/src/app/layout.tsx`
- Modify: `frontend/src/app/page.tsx`

**Step 1: Add schema builders**

Create typed builders for:
- `Organization`
- `WebSite`
- `FAQPage`

Keep the first pass intentionally small. Do not add `Review`, `AggregateRating`, or unsupported claims.

**Step 2: Add a tiny JSON-LD rendering component**

Create `frontend/src/components/site/JsonLd.tsx` that renders:
```tsx
<script type="application/ld+json" />
```
with safely stringified JSON.

**Step 3: Render global entity schema**

Inject `Organization` and `WebSite` JSON-LD from indexable public layout/page scope.

**Step 4: Keep copy accurate**

Do not describe features as live if the product copy elsewhere still frames them as upcoming or beta-limited.

**Step 5: Verify rendered output**

Run:
```bash
cd frontend && npm run dev
curl -s http://localhost:3000 | rg "application/ld\\+json|FAQPage|Organization|WebSite"
```
Expected: JSON-LD scripts are present in the homepage HTML.

**Step 6: Commit**

Run:
```bash
git add frontend/src/lib/seo/schema.ts frontend/src/components/site/JsonLd.tsx frontend/src/app/layout.tsx frontend/src/app/page.tsx
git commit -m "feat: add valid json-ld helpers for public pages"
```

---

### Task 7: Add a Compact Homepage FAQ Section Backed by `FAQPage` Schema

**Files:**
- Create: `frontend/src/components/landing/LandingFaq.tsx`
- Create: `frontend/src/components/landing/LandingFaq.module.css`
- Modify: `frontend/src/app/page.tsx`
- Modify: `frontend/src/lib/seo/schema.ts`

**Step 1: Add FAQ content as visible homepage content**

Create a compact section placed near the bottom of the homepage, after the current landing content and before the footer-adjacent end of the experience.

Keep it visually restrained:
- 4 to 6 questions
- short answers
- no hero-level styling
- no accordion library dependency unless native `<details>` is insufficient

**Step 2: Use only accurate, durable questions**

Default question set:
- What is PresentPro?
- What can I practice with PresentPro?
- Is PresentPro in private beta?
- How does PresentPro handle privacy?
- Do I need to create my own prompts or drills?

Avoid unsupported claims such as public user counts, performance guarantees, or unlaunched feature promises.

**Step 3: Back the visible FAQ with `FAQPage` schema**

Generate FAQ JSON-LD from the same source data used to render the visible questions.

Do not maintain duplicated question text in two places.

**Step 4: Keep homepage changes localized**

Do not rewrite the hero or large landing sections in this task.

**Step 5: Verify semantics and rendering**

Run:
```bash
cd frontend && npm run dev
curl -s http://localhost:3000 | rg "FAQPage|What is PresentPro|private beta"
```
Expected: both visible FAQ text and FAQ schema are present.

**Step 6: Commit**

Run:
```bash
git add frontend/src/components/landing/LandingFaq.tsx frontend/src/components/landing/LandingFaq.module.css frontend/src/app/page.tsx frontend/src/lib/seo/schema.ts
git commit -m "feat: add homepage faq with matching faq schema"
```

---

### Task 8: Reduce Scroll Tax in the Features Section

**Files:**
- Modify: `frontend/src/components/landing/LandingFeatures.module.css`
- Modify: `frontend/src/components/landing/LandingFeatures.tsx` (only if stage mechanics need minor tuning)

**Step 1: Keep the feature-stage concept**

Do not replace the section with a static block in this phase.

**Step 2: Cut the total scroll budget materially**

Current issue:
- `.sentinels` is `500vh`
- one sentinel is `320vh`

Target direction:
- reduce total section travel to roughly `240vh` to `300vh`
- make each stage reachable quickly
- keep stage changes feeling intentional instead of exhausting

**Step 3: Prefer CSS budget reduction over JS rewrites**

Primary changes should be in CSS:
- lower `.sentinels` height
- remove or sharply reduce the oversized stage-1 sentinel
- keep the sticky viewport behavior intact

Only touch observer thresholds in `LandingFeatures.tsx` if the shorter scroll budget makes stage detection unstable.

**Step 4: Verify user flow manually**

Run:
```bash
cd frontend && npm run dev
```

Manual check:
- landing hero still feels deliberate
- the feature section no longer traps the user for multiple viewport-heights
- the improvement-plan section becomes reachable much sooner on desktop and mobile widths

**Step 5: Commit**

Run:
```bash
git add frontend/src/components/landing/LandingFeatures.module.css frontend/src/components/landing/LandingFeatures.tsx
git commit -m "feat: reduce landing features scroll tax"
```

---

### Task 9: Final Verification and Review Checklist

**Files:**
- Verify only: `frontend/src/app/layout.tsx`
- Verify only: `frontend/src/app/page.tsx`
- Verify only: `frontend/src/app/pricing/page.tsx`
- Verify only: `frontend/src/app/robots.ts`
- Verify only: `frontend/src/app/sitemap.ts`
- Verify only: `frontend/src/lib/seo/schema.ts`
- Verify only: `frontend/src/components/landing/LandingFaq.tsx`
- Verify only: `frontend/src/components/landing/LandingFeatures.module.css`

**Step 1: Run lint**

Run:
```bash
cd frontend && npm run lint
```
Expected: no new lint errors.

**Step 2: Run production build**

Run:
```bash
cd frontend && npm run build
```
Expected: App Router metadata, robots, sitemap, and client/server boundaries all compile cleanly.

**Step 3: Spot-check generated SEO output**

Run:
```bash
cd frontend && npm run dev
curl -s http://localhost:3000 | rg "canonical|application/ld\\+json|og:|twitter:"
curl -s http://localhost:3000/robots.txt
curl -s http://localhost:3000/sitemap.xml
```
Expected:
- homepage HTML contains canonical and JSON-LD output
- robots includes sitemap reference
- sitemap includes only intended public pages

**Step 4: Run the engineering review gate**

Review against:
- `docs/engineering/ARCHITECTURE_IMPLEMENTATION_GUIDE.md`
- `docs/engineering/PERFORMANCE_AND_COMPLEXITY_STANDARD.md`
- `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md`

Specifically confirm:
- no duplicate SEO constants across files
- no invalid schema for invisible content
- no accidental indexation of authenticated or utility routes
- no landing redesign drift

**Step 5: Commit the verification checkpoint**

Run:
```bash
git add frontend/src/app/layout.tsx frontend/src/app/page.tsx frontend/src/app/pricing/page.tsx frontend/src/app/pricing/PricingPageClient.tsx frontend/src/app/terms/page.tsx frontend/src/app/robots.ts frontend/src/app/sitemap.ts frontend/src/lib/seo/site.ts frontend/src/lib/seo/metadata.ts frontend/src/lib/seo/schema.ts frontend/src/components/site/JsonLd.tsx frontend/src/components/landing/LandingFaq.tsx frontend/src/components/landing/LandingFaq.module.css frontend/src/components/landing/LandingFeatures.module.css frontend/.env.example docs/plans/2026-03-05-technical-seo-faq-scroll-tax.md
git commit -m "feat: add technical seo foundation and homepage faq"
```
