# SEO Content Hub Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a crawlable blog and resources hub to PresentPro, backed by `docs/blogideas.md`, with 100 statically generated article pages.

**Architecture:** Keep the system frontend-only and build-time driven. Parse `docs/blogideas.md` on the server/build side into a typed content model, then feed static Next.js routes for `/blog`, `/blog/[slug]`, and `/resources`, plus sitemap, robots, and structured data updates.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, CSS Modules, existing PresentPro SEO utilities.

---

## Problem Statement

PresentPro has public marketing pages and some SEO utilities, but it does not currently expose a structured content surface for long-tail search traffic. The request is to add a Greptile-style blog landing page, a reusable article template, and a resources hub, then turn the topic inventory in `docs/blogideas.md` into 100 crawlable pages.

## User-Visible Outcome

- Visitors can browse `/blog` for all articles and click into `/blog/[slug]`.
- Visitors can browse `/resources` for curated learning paths and category collections.
- Search engines can crawl the new routes via sitemap, robots, canonical metadata, and article/list structured data.

## Non-Goals

- Full CMS/editor workflow.
- User-authored or database-backed publishing.
- Search, pagination, or newsletter capture backend work.

## Data Flow Summary

1. Server/build code reads `docs/blogideas.md`.
2. Parser extracts structured topic rows and normalizes them into typed blog entries.
3. Blog and resources routes render from the generated in-memory corpus.
4. `generateStaticParams`, `generateMetadata`, sitemap, and robots reference the same corpus.

## Failure Behavior Summary

- If `docs/blogideas.md` cannot be found or parsed, build-time code throws with a clear error.
- If the file yields only 99 parsed rows, a documented fallback entry is appended so the site still exposes 100 articles.

## Security Implications

- No auth, billing, or user data changes.
- Content source is local documentation only.
- No user-controlled HTML injection path is introduced.

## Performance Considerations

- All routes are static and generated from a local file.
- No runtime network fetch is added.
- Content generation is memoized at module scope to avoid repeated parsing during a build/request cycle.

