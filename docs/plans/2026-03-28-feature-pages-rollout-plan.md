# Public Feature Pages Rollout Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build three crawlable public feature pages for PresentPro, add a `Features` dropdown to the public topbar, and wire sitemap/robots/internal links so the pages are indexable and navigable.

**Architecture:** Use a single server-rendered App Router feature route backed by a typed content registry so all three pages share one layout and only vary by structured copy. Keep route orchestration thin, keep page content in a dedicated content module, and keep the UI in reusable presentational sections that match the repeated Greptile-style pattern without introducing client-side-only navigation or SEO-hostile rendering.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, CSS Modules, existing SEO helpers in `frontend/src/lib/seo`, source-based unit tests via `tsx --test`.

---

## Problem Statement

The public PresentPro site currently exposes only the homepage, pricing page, contact page, and terms page in the top-level marketing flow. The requested feature pages do not exist as dedicated routes, so they are not crawlable, cannot be linked from a `Features` dropdown, and cannot accumulate feature-specific search intent over time.

## User-Visible Outcome

Visitors can open a `Features` dropdown from the public topbar and navigate to:

- `/features/in-depth-feedback`
- `/features/real-world-drills`
- `/features/improvement-plans`

Each page uses the same polished feature-page structure:

- Hero with direct headline, explanatory copy, CTA, and product visual
- Proof / credibility band
- `How it works` section
- Deeper capability sections
- Sibling feature cross-links
- Bottom CTA

## Explicit Non-Goals

- Do not add interview-prep or DECA roleplay public pages in this pass.
- Do not change backend behavior or app-authenticated routes.
- Do not redesign the entire homepage.
- Do not introduce CMS, MDX, or database-backed marketing content.
- Do not copy Greptile branding, copywriting, or assets verbatim; only copy the structural pattern.

## Data Flow Summary

1. User requests `/features/[slug]`.
2. Server route resolves `slug` against a typed local content registry.
3. Route generates metadata and renders a shared feature-page component.
4. Topbar dropdown and sibling-feature cards link to the same static routes.
5. Sitemap and robots entries expose the pages to crawlers.

## Failure Behavior Summary

- Unknown feature slug returns `404` via `notFound()`.
- Missing content registry keys fail at build/test time through TypeScript typing and source tests.
- If styles regress, the pages still render as normal HTML; no client-side feature-page hydration should be required.

## Security Implications

- Low risk change: public marketing routes only.
- No new auth, billing, or user-scoped data access.
- Avoid rendering feature content from untrusted input; keep all copy static in source.

## Performance Considerations

- Keep all feature pages server-rendered static content.
- Avoid heavy client-side motion or interactive dropdown logic that blocks crawlability.
- Reuse one layout/component system to avoid duplicated bundles and maintenance drift.

## Design Context To Preserve

This plan must stay aligned with the existing design context in `/Users/harshit/coding/presentpro-web/.impeccable.md`:

- Light mode only
- Disciplined, premium, understandable tone
- Calm, serious prep-workspace feel
- No generic SaaS cards or decorative AI-glow styling
- Strong typography and restrained hierarchy over loud marketing gimmicks

The new feature pages should borrow Greptile's information architecture and section rhythm, but keep PresentPro's paper-toned, premium, high-stakes-practice brand.

## Proposed File Shape

**Create:**

- `frontend/src/lib/content/featurePages.ts`
- `frontend/src/components/site/FeaturePage.tsx`
- `frontend/src/components/site/FeaturePage.module.css`
- `frontend/src/app/features/[slug]/page.tsx`
- `frontend/src/lib/__tests__/featurePagesSource.test.ts`

**Modify:**

- `frontend/src/components/site/Topbar.tsx`
- `frontend/src/components/site/Topbar.module.css`
- `frontend/src/app/sitemap.ts`
- `frontend/src/app/robots.ts`
- `frontend/src/components/landing/LandingFeatures.tsx`
- `frontend/src/lib/__tests__/topbarSource.test.ts`

## Route and Content Strategy

Use one dynamic feature route instead of three duplicated page files.

Recommended registry shape in `frontend/src/lib/content/featurePages.ts`:

```ts
export const featurePageSlugs = [
  "in-depth-feedback",
  "real-world-drills",
  "improvement-plans",
] as const;

export type FeaturePageSlug = (typeof featurePageSlugs)[number];

export type FeaturePageContent = {
  slug: FeaturePageSlug;
  navLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  proofItems: Array<{ value: string; label: string }>;
  howItWorks: Array<{ step: string; title: string; body: string }>;
  sections: Array<{ eyebrow: string; title: string; body: string; visualLabel: string }>;
  bottomCtaTitle: string;
  bottomCtaBody: string;
};
```

This keeps the route thin and lets the topbar dropdown, landing links, sitemap, and sibling-feature cards all read from the same source of truth.

## Content Direction For First Draft

Use these first-pass content anchors unless product review changes them:

- `In-Depth Feedback`
  Focus on session diagnostics, identifying weak spots, and showing what to improve next.
- `Real World Drills`
  Focus on the drill library, realistic scenarios, and practicing the exact situation users are preparing for.
- `Improvement Plans`
  Focus on recurring patterns across sessions, prioritization, and what to work on next over time.

All three pages should use consistent CTA language:

- Primary CTA: `Try PresentPro`
- Primary CTA href: `/demo`

## Task 1: Lock source-of-truth content and slugs

**Files:**

- Create: `frontend/src/lib/content/featurePages.ts`
- Test: `frontend/src/lib/__tests__/featurePagesSource.test.ts`

**Step 1: Write the failing test**

Add a source test that asserts:

- the three slugs exist exactly once
- each feature has a `navLabel`
- each feature has hero copy, `howItWorks`, and deeper sections
- all CTAs point to `/demo`

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: FAIL because `featurePages.ts` and the new test target do not exist yet.

**Step 3: Write minimal implementation**

Create `featurePages.ts` with:

- `featurePageSlugs`
- `FeaturePageSlug` and `FeaturePageContent` types
- `featurePages` record keyed by slug
- helper exports like `featurePageList`

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: PASS with all slug/content assertions green.

**Step 5: Commit**

```bash
git add frontend/src/lib/content/featurePages.ts frontend/src/lib/__tests__/featurePagesSource.test.ts
git commit -m "feat: add public feature page content registry"
```

## Task 2: Add the shared feature-page UI shell

**Files:**

- Create: `frontend/src/components/site/FeaturePage.tsx`
- Create: `frontend/src/components/site/FeaturePage.module.css`
- Test: `frontend/src/lib/__tests__/featurePagesSource.test.ts`

**Step 1: Write the failing test**

Extend the source test to assert the page shell includes:

- hero heading + description + CTA
- proof band markup
- `How it works` section
- sibling feature links section
- bottom CTA section

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: FAIL because the component does not exist yet.

**Step 3: Write minimal implementation**

Create a presentational component roughly shaped like:

```tsx
export function FeaturePage({ content }: { content: FeaturePageContent }) {
  return (
    <>
      <section>{/* hero */}</section>
      <section>{/* proof */}</section>
      <section>{/* how it works */}</section>
      <section>{/* deep sections */}</section>
      <section>{/* explore other features */}</section>
      <section>{/* bottom CTA */}</section>
    </>
  );
}
```

Style it to match the existing premium, restrained design language while preserving Greptile's section rhythm.

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/components/site/FeaturePage.tsx frontend/src/components/site/FeaturePage.module.css frontend/src/lib/__tests__/featurePagesSource.test.ts
git commit -m "feat: add reusable public feature page shell"
```

## Task 3: Add the server route and metadata

**Files:**

- Create: `frontend/src/app/features/[slug]/page.tsx`
- Modify: `frontend/src/lib/content/featurePages.ts`
- Test: `frontend/src/lib/__tests__/featurePagesSource.test.ts`

**Step 1: Write the failing test**

Add assertions that:

- the route uses `generateStaticParams`
- the route calls `notFound()` for invalid slugs
- metadata uses the feature slug/content
- the route renders `<Topbar />`, `<FeaturePage />`, and `<Footer />`

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: FAIL because the route file does not exist yet.

**Step 3: Write minimal implementation**

Use a thin route file:

```tsx
export function generateStaticParams() {
  return featurePageList.map((feature) => ({ slug: feature.slug }));
}

export async function generateMetadata({ params }: Props) {
  // resolve content and call createPageMetadata(...)
}

export default async function FeaturePageRoute({ params }: Props) {
  // resolve content or notFound()
  // render Topbar, main FeaturePage, Footer
}
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/features/[slug]/page.tsx frontend/src/lib/content/featurePages.ts frontend/src/lib/__tests__/featurePagesSource.test.ts
git commit -m "feat: add public feature routes"
```

## Task 4: Add a crawlable `Features` dropdown to the public topbar

**Files:**

- Modify: `frontend/src/components/site/Topbar.tsx`
- Modify: `frontend/src/components/site/Topbar.module.css`
- Modify: `frontend/src/lib/__tests__/topbarSource.test.ts`

**Step 1: Write the failing test**

Add source assertions for:

- a visible `Features` trigger in the public topbar
- links to all three feature routes
- mobile menu includes the same feature links
- implementation stays HTML-first and crawlable, avoiding JS-only popover state

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- topbarSource.test.ts
```

Expected: FAIL because the current topbar only contains `Pricing` and `Contact`.

**Step 3: Write minimal implementation**

Prefer semantic HTML using `<details>` / `<summary>` for the dropdown so the links remain in the server-rendered HTML and work without client JS.

Keep:

- existing logo and right-side CTA behavior
- current mobile menu pattern

Add:

- desktop `Features` dropdown
- feature links grouped before `Pricing` and `Contact`

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- topbarSource.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/components/site/Topbar.tsx frontend/src/components/site/Topbar.module.css frontend/src/lib/__tests__/topbarSource.test.ts
git commit -m "feat: add public features dropdown navigation"
```

## Task 5: Wire internal links from the homepage feature section

**Files:**

- Modify: `frontend/src/components/landing/LandingFeatures.tsx`
- Test: `frontend/src/lib/__tests__/landingFeaturesSource.test.ts`

**Step 1: Write the failing test**

Update the landing features source test to assert:

- homepage feature cards point to the new public feature routes
- homepage no longer sends all feature-card CTAs to `/demo`

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- landingFeaturesSource.test.ts
```

Expected: FAIL because all current card CTAs point to `/demo`.

**Step 3: Write minimal implementation**

Update each landing feature card href to the matching public feature page:

- feedback-related card -> `/features/in-depth-feedback`
- drill-related card -> `/features/real-world-drills`
- progress/improvement-related card -> `/features/improvement-plans`

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- landingFeaturesSource.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/components/landing/LandingFeatures.tsx frontend/src/lib/__tests__/landingFeaturesSource.test.ts
git commit -m "feat: link landing feature cards to public feature pages"
```

## Task 6: Expose the pages to crawlers

**Files:**

- Modify: `frontend/src/app/sitemap.ts`
- Modify: `frontend/src/app/robots.ts`
- Modify: `frontend/src/lib/__tests__/featurePagesSource.test.ts`

**Step 1: Write the failing test**

Add assertions that:

- sitemap includes all three feature routes
- robots `allow` includes `/features`

**Step 2: Run test to verify it fails**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: FAIL because sitemap/robots do not include feature routes yet.

**Step 3: Write minimal implementation**

Update:

- `sitemap.ts` to append each feature route
- `robots.ts` to allow `/features`

Do not expand crawl access to authenticated routes.

**Step 4: Run test to verify it passes**

Run:

```bash
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/sitemap.ts frontend/src/app/robots.ts frontend/src/lib/__tests__/featurePagesSource.test.ts
git commit -m "feat: add feature pages to public crawl surfaces"
```

## Task 7: Full verification and review

**Files:**

- Review all files changed above

**Step 1: Run targeted tests**

Run:

```bash
cd frontend && npm run test:unit -- topbarSource.test.ts
cd frontend && npm run test:unit -- landingFeaturesSource.test.ts
cd frontend && npm run test:unit -- featurePagesSource.test.ts
```

Expected: PASS.

**Step 2: Run lint and build**

Run:

```bash
cd frontend && npm run lint
cd frontend && npm run build
```

Expected: PASS with no route-generation or type errors.

**Step 3: Manual verification**

Check:

- `/features/in-depth-feedback`
- `/features/real-world-drills`
- `/features/improvement-plans`
- desktop dropdown in public topbar
- mobile menu feature links
- homepage feature-card links
- `/sitemap.xml`
- `/robots.txt`

**Step 4: Review against standards**

Confirm:

- route file stays orchestration-only
- no client-only nav dependency
- no auth/crawl regressions
- copy/layout follows PresentPro design context from `.impeccable.md`

**Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add public feature pages"
```

## Pushback / Risk Notes

- Do not literally clone Greptile's copy, brand styling, or imagery. Copying layout structure is acceptable; copying expression is not.
- Do not implement the dropdown as a client-only hover menu that hides links from crawlers or keyboard users.
- Do not create three separate hard-coded page implementations unless the content diverges dramatically later; that would add avoidable drift.
- Do not add interview-prep or DECA roleplay pages in this plan. They should be a separate IA/content decision after the feature family is live.

## Verification Evidence Required Before Completion

- Commands executed
- Targeted tests run
- Lint/build result
- Manual route checks
- Residual risk notes, if any

## Residual Risks

- The first-pass copy may need refinement to better match product positioning.
- The visual hierarchy may need one or two iterations to feel sufficiently close to the Greptile reference while still preserving PresentPro's brand.
- If the user later wants `Interview Prep` and `DECA Roleplay Prep`, the nav IA may need a second dropdown rather than continuing to overload `Features`.
