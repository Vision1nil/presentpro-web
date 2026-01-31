# Landing Redesign (Coach → Web)

Goal: make `presentpro-web`’s landing page feel like `presentprocoach/src` (typography + layout + motion + “skeleton line” separators) while keeping the PresentPro green accent — but with **higher contrast** (dark landing) and **minimal background gradients**.

Constraints:
- Keep current color tokens (`frontend/src/app/globals.css`) as the source of truth.
- Replace “waitlist” CTAs with **Sign up** (`/signup`).
- **No FAQ section** (not implemented in this repo).
- Reuse existing UI components where possible (`Button`, `Topbar`, `Footer`), but allow landing-only styling overrides.

## What we’re copying from `presentprocoach/src`

### Typography system
- Body font: **Inter**
- Display / heading font: **Satoshi**
- Tight tracking, heavy weights for headlines, and roomy section spacing.

### Layout & section flow (coach Index.tsx)
Coach flow:
1) Header (sticky, light blur on scroll)
2) Hero (3-column: headline / animated rings + mock / badge + explainer)
3) Features (rail with step phases; content changes as you move through it)
4) Improvement Plan (animated card + bullets)
5) Personas (interactive “moments”)
6) Privacy (big statement + visual effect)
7) FAQ (skip in web)
8) Footer (large brand wordmark background)

We mirror this in web, but adapted to “Phase 1” (web dashboard + practice session tracking).

## Component plan (web)

Create `frontend/src/components/landing/*` to keep the landing UI modular and easy to iterate:

- `LandingHero`
  - 3-column layout
  - Concentric rotating rings + glow behind a “dashboard mock” card
  - CTA: primary **Create account** → `/signup`, secondary **Sign in** → `/login`
  - Sub-CTA: “Explore features” → `#features`

- `LandingFeatures` (client component)
  - Rail of 3 phases (coach’s “While / As / After” style)
  - Simplified scroll-driven stage switching via `IntersectionObserver`
  - Preserve the “stage background” feel via CSS radial gradients (still green, still light)

- `LandingImprovementPlan` (client component)
  - “scan line” effect when section enters viewport
  - Progress rows + right-side bullet list

- `LandingPersonas` (client component)
  - A lightweight orbital layout: selectable “moments” around a ring
  - On select: show the moment detail in the center card

- `LandingPrivacy`
  - Keep the privacy-first messaging but give it a larger “hero-section” treatment
  - Minimal motion (CSS) for a modern feel without new heavy deps

- `LandingSignupCta`
  - Final CTA strip before footer

## Token mapping (keep color scheme)

Use current tokens from `frontend/src/app/globals.css`:
- Background/surfaces: `--pp-bg`, `--pp-bg-subtle`, `--pp-surface`
- Text: `--pp-text`, `--pp-text-muted`
- Accent: `--pp-accent`, `--pp-accent-2`

Add only “derived” tokens if needed (e.g. `--pp-glow`, `--pp-ring`) but never replace the core palette.

Landing contrast:
- Landing uses a dark token override via `.pp-landing-dark` on the landing root (`frontend/src/app/page.tsx`).
- Other pages keep the default (light) tokens.

## Navigation rules

- Landing top nav shows anchors:
  - Features → `#features`
  - Built for → `#personas`
  - Privacy → `#privacy`
  - (No FAQ link)
- Legal and auth pages keep Privacy/Terms links.

## Checklist (definition of done)

- `frontend/src/app/page.tsx` matches the coach section rhythm.
- Fonts: Inter (body) + Satoshi (headings) applied globally.
- Waitlist strings are gone from the web landing.
- No FAQ section rendered anywhere on the landing.
- Mobile layout stays usable and visually consistent.
- `frontend` builds and lints cleanly.
