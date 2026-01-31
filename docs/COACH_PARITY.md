# PresentPro Landing Parity (presentprocoach → presentpro-web)

Goal: reproduce the *interaction patterns* and typography rhythm from `/Users/harshit/coding/presentprocoach/src`, while keeping the **presentpro-web** landing’s overall theme (white app surface, black navbar) and the Gettacar-green palette.

## Source of Truth (coach)

- Fonts + typography mapping: `presentprocoach/src/index.css`
  - Body: `Inter`
  - Headings: `Satoshi`
  - Reduced motion: disables animation + smooth scroll
- Landing section order: `presentprocoach/src/pages/Index.tsx`
- Signature scroll-stop (“Privacy infinity”):  
  - Wrapper + scroll progress: `presentprocoach/src/components/PrivacySection.tsx`
  - Sticky stage + SVG draw: `presentprocoach/src/components/ui/google-gemini-effect.tsx`

## presentpro-web Landing Map

- Page composition: `frontend/src/app/page.tsx`
- Hero: `frontend/src/components/landing/LandingHero.tsx`, `frontend/src/components/landing/LandingHero.module.css`
- Scroll-driven features rail: `frontend/src/components/landing/LandingFeatures.tsx`, `frontend/src/components/landing/LandingFeatures.module.css`
- Improvement plan scan-card: `frontend/src/components/landing/LandingImprovementPlan.tsx`, `frontend/src/components/landing/LandingImprovementPlan.module.css`
- “Who it’s for” + radial orbit: `frontend/src/components/landing/LandingPersonas.tsx`, `frontend/src/components/ui/radial-orbital-timeline.tsx`
- Privacy scroll-stop: `frontend/src/components/landing/LandingPrivacyInfinity.tsx`, `frontend/src/components/ui/google-gemini-effect.tsx`
- Bottom signup CTA: `frontend/src/components/landing/LandingSignupCta.tsx`, `frontend/src/components/landing/LandingSignupCta.module.css`

## Theme + Tokens (web)

- Global palette + type: `frontend/src/app/globals.css`
  - App surface: white (`--background`)
  - Navbar: black (`--pp-topbar-bg`)
  - Accent greens: `#264016`, `#9ECA83`, `#74C044`, `#324029`, `#548C31`
  - Tailwind/shadcn tokens mapped to those colors (notably `--primary`, `--secondary`, `--ring`)

## Privacy Scroll-Stop Pattern (how it works)

1. Create a tall scroll container (`h-[400vh]`) that owns scroll progress:
   - `frontend/src/components/landing/LandingPrivacyInfinity.tsx`
2. Pin a “stage” in the viewport using `position: sticky` (the content looks static while scroll drives the animation):
   - `frontend/src/components/ui/google-gemini-effect.tsx`
3. Use Framer Motion `useScroll` + `useTransform` to map `scrollYProgress → pathLength` (draw-on-scroll):
   - `LandingPrivacyInfinity` passes five `pathLength` MotionValues into `GoogleGeminiEffect`
4. Ensure the “Sign up” CTA is part of the sticky stage (so it stays visible while the SVG completes):
   - `google-gemini-effect.tsx` uses a centered `Link` with green `bg-primary`

## “Features” Scroll Time (coach-like pacing)

- The middle stage (“As you build the habit”) intentionally lasts longer by increasing its sentinel height:
  - `frontend/src/components/landing/LandingFeatures.module.css`

