# Infinity Privacy Scroll (Coach → Web)

This documents the “infinity” / animated SVG privacy section from `presentprocoach`, and how it’s ported into this repo.

## Source components (presentprocoach)

- Scroll container + MotionValues: `/Users/harshit/coding/presentprocoach/src/components/PrivacySection.tsx`
- Sticky animated SVG: `/Users/harshit/coding/presentprocoach/src/components/ui/google-gemini-effect.tsx`

## How the effect works

1) The **section is very tall**: `h-[400vh]` creates long scroll space.
2) `framer-motion`’s `useScroll({ target, offset: ["start start","end start"] })` maps scrolling through that section into a `scrollYProgress` motion value from `0 → 1`.
3) Five `useTransform` calls map `scrollYProgress` `[0 → 0.8]` into `pathLength` values (`0 → 1.2`) with staggered starts (0.2, 0.15, 0.1, 0.05, 0).
4) The renderer is **sticky**: `sticky top-40`, so the header + SVG stay fixed while you scroll.
5) The SVG has multiple `motion.path` strokes; their `style={{ pathLength }}` makes them “draw on” as you scroll.
6) A blurred duplicate of several paths adds glow via `feGaussianBlur`.
7) A centered CTA is positioned absolutely on top of the SVG.

## Port in presentpro-web

Files:
- `frontend/src/components/landing/LandingPrivacyInfinity.tsx`
- `frontend/src/components/ui/google-gemini-effect.tsx`
- `frontend/src/lib/utils.ts`

Dependencies:
- `framer-motion`
- `clsx`
- `tailwind-merge`

Theme tokens:
- Tailwind config uses CSS variables (`--background`, `--foreground`, `--primary`, etc.)
- Landing enables dark tokens via the `pp-landing-dark dark` wrapper class in `frontend/src/app/page.tsx`.

## Notes

- The original coach CTA opens a waitlist modal; in web this is replaced with a `/signup` link.
- The SVG gradient strokes are part of the “infinity line” look; the rest of the landing reduces/removes background gradients.

