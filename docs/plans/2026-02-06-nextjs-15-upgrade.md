 # Next.js 15.5.10 + React 19 Upgrade Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Upgrade from Next.js 14.2.35 + React 18 to **Next.js 15.5.10** + React 19, fixing all required breaking changes.

**Architecture:** The upgrade touches 3 required areas: (1) package versions, (2) async request APIs (`cookies()`, `headers()`, `searchParams`), (3) awaiting Supabase server client call sites. React 19 `forwardRef` migration is optional (deprecation path, not a hard breaking change). `startTransition` is not universally required for Server Actions.

**Tech Stack:** Next.js 15.5.10, React 19, TypeScript, @supabase/ssr, Tailwind CSS v4

---

## Pre-flight: All dependencies are React 19 compatible

No library blockers. Confirmed compatible:
- framer-motion ^12.29.2 (supports React 19)
- @radix-ui/react-slot ^1.2.4 (supports React 19)
- next-themes ^0.4.6 (supports React 19)
- lucide-react ^0.563.0 (supports React 19)
- react-markdown ^10.1.0 (supports React 19)
- usehooks-ts ^3.1.1 (supports React 19)
- All other deps have no React peer dependency

Also verify local Node.js runtime is compatible with Next.js 15.5.10:
- Required: Node `^18.18.0 || ^19.8.0 || >=20.0.0`

---

### Task 1: Upgrade package versions (pin Next.js to 15.5.10)

**Files:**
- Modify: `frontend/package.json`

**Step 1: Install new versions**

Run:
```bash
cd frontend && npm install next@15.5.10 eslint-config-next@15.5.10 react@^19.0.0 react-dom@^19.0.0 @types/react@^19.0.0 @types/react-dom@^19.0.0
```

**Step 2: Verify install succeeded**

Run: `cd frontend && npm ls next react react-dom`
Expected: next@15.5.10, react@19.x, react-dom@19.x with no peer dependency errors

**Step 3: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "chore: upgrade to Next.js 15 + React 19"
```

---

### Task 2: Make `createSupabaseServerClient` async (cookies() is now async)

**Files:**
- Modify: `frontend/src/lib/supabase/server.ts`

**Step 1: Update function to async**

Change `server.ts` to:
```typescript
import { createServerClient } from "@supabase/ssr";
import type { SetAllCookies } from "@supabase/ssr";
import { cookies } from "next/headers";
import { assertSupabaseClientEnv, getSupabasePublicKey, getSupabaseUrl } from "./config";

export async function createSupabaseServerClient() {
  assertSupabaseClientEnv();
  const url = getSupabaseUrl();
  const key = getSupabasePublicKey();

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // setAll can be called from Server Components where mutating cookies is not allowed.
        }
      }
    }
  });
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/supabase/server.ts
git commit -m "fix: make createSupabaseServerClient async for Next.js 15 cookies()"
```

---

### Task 3: Update all `createSupabaseServerClient()` call sites to await

**Files (10 files):**
- Modify: `frontend/src/app/app/layout.tsx:21`
- Modify: `frontend/src/app/app/page.tsx:83`
- Modify: `frontend/src/app/app/profile/page.tsx:8`
- Modify: `frontend/src/app/login/page.tsx:20`
- Modify: `frontend/src/app/signup/page.tsx:20`
- Modify: `frontend/src/app/login/actions.ts:58`
- Modify: `frontend/src/app/signup/actions.ts:82`
- Modify: `frontend/src/app/app/actions.ts:7`
- Modify: `frontend/src/app/app/profile/actions.ts:8,36`
- Modify: `frontend/src/lib/services/serverApi.ts:6`

**Step 1: Add `await` to every call**

In each file, change:
```typescript
const supabase = createSupabaseServerClient();
```
to:
```typescript
const supabase = await createSupabaseServerClient();
```

All call sites are already in async functions (Server Components are async, Server Actions are async), so no signature changes needed on the callers.

**Step 2: Verify build**

Run: `cd frontend && npx next build`
Expected: Build succeeds with no type errors

**Step 3: Commit**

```bash
git add frontend/src/app frontend/src/lib/services/serverApi.ts
git commit -m "fix: await createSupabaseServerClient at all call sites"
```

---

### Task 4: Make `headers()` calls async

**Files:**
- Modify: `frontend/src/app/login/actions.ts:22-23,43`
- Modify: `frontend/src/app/signup/actions.ts:16,83`

**Step 1: Update login/actions.ts**

Change the `getClientIP` function (around line 23):
```typescript
// Before
function getClientIP(): string {
  const headersList = headers();
}
// After
async function getClientIP(): Promise<string> {
  const headersList = await headers();
}
```

Then update caller:
```typescript
// Before
const clientIP = getClientIP();
// After
const clientIP = await getClientIP();
```

**Step 2: Update signup/actions.ts**

Same pattern for `getClientIP` + caller, and update origin lookup:
```typescript
// Before
const origin = headers().get("origin") ?? "http://localhost:3000";
// After
const origin = (await headers()).get("origin") ?? "http://localhost:3000";
```

**Step 3: Verify build**

Run: `cd frontend && npx next build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/app/login/actions.ts frontend/src/app/signup/actions.ts
git commit -m "fix: await headers() calls for Next.js 15"
```

---

### Task 5: Make `searchParams` prop async in Server Components

**Files:**
- Modify: `frontend/src/app/login/page.tsx:13-16`
- Modify: `frontend/src/app/signup/page.tsx:13-16`

**Step 1: Update login/page.tsx**

Change the component signature:
```typescript
// Before
export default async function LoginPage({
  searchParams
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const error = typeof searchParams.error === "string" ? searchParams.error : "";

// After
export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await searchParams;
  const error = typeof resolvedParams.error === "string" ? resolvedParams.error : "";
```

Update all references to `searchParams.xxx` to use `resolvedParams.xxx` in the rest of the component.

**Step 2: Apply same change to signup/page.tsx**

Same pattern.

**Step 3: Verify build**

Run: `cd frontend && npx next build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add frontend/src/app/login/page.tsx frontend/src/app/signup/page.tsx
git commit -m "fix: make searchParams async in login/signup Server Components"
```

---

### Task 6 (Optional): Migrate `forwardRef` from Button component (React 19 deprecation path)

**Files:**
- Modify: `frontend/src/components/ui/button.tsx:36-54`

`forwardRef` still works in React 19 and is not a required blocker for this upgrade. Do this only if you want to proactively adopt the React 19 ref-as-prop pattern.

**Step 1: Rewrite Button without forwardRef (optional)**

```typescript
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  ref?: React.Ref<HTMLButtonElement>
}

function Button({ className, variant, size, asChild = false, ref, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  )
}
Button.displayName = "Button"

export { Button, buttonVariants }
```

**Step 2: Verify build**

Run: `cd frontend && npx next build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add frontend/src/components/ui/button.tsx
git commit -m "refactor: remove forwardRef from Button for React 19"
```

---

### Task 7 (Optional): Migrate `forwardRef` from Card components (React 19 deprecation path)

**Files:**
- Modify: `frontend/src/components/ui/card.tsx` (6 components)

`forwardRef` still works in React 19 and is not a required blocker for this upgrade. Do this only if you want to proactively adopt the React 19 ref-as-prop pattern.

**Step 1: Rewrite all 6 Card components without forwardRef (optional)**

For each component (Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter), convert from:
```typescript
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("...", className)} {...props} />
  ),
)
Card.displayName = "Card"
```

To:
```typescript
function Card({ className, ref, ...props }: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return <div ref={ref} className={cn("...", className)} {...props} />
}
Card.displayName = "Card"
```

Apply to all 6 components with their respective element types:
- Card: `HTMLDivElement`
- CardHeader: `HTMLDivElement`
- CardTitle: `HTMLHeadingElement` (renders `<h3>`)
- CardDescription: `HTMLParagraphElement`
- CardContent: `HTMLDivElement`
- CardFooter: `HTMLDivElement`

**Step 2: Verify build**

Run: `cd frontend && npx next build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add frontend/src/components/ui/card.tsx
git commit -m "refactor: remove forwardRef from Card components for React 19"
```

---

### Task 8: Final verification

**Step 1: Full build**

Run: `cd frontend && npx next build`
Expected: Build succeeds with no errors, all routes compile

**Step 2: Dev server smoke test**

Run: `cd frontend && npm run dev`

Manually test:
- Landing page loads
- Login page loads with/without `?error=` param
- Signup page loads
- Dashboard loads (auth redirect works)
- Profile page loads
- Coach note deletion works
- Navigation between pages works

**Step 3: Commit any remaining fixes if needed**

---

## Not required (confirmed safe)

| Item | Reason |
|------|--------|
| `useSearchParams()` in client components (7 files) | Hook stays synchronous in Next.js 15 |
| `useParams()` in client components (3 files) | Hook stays synchronous in Next.js 15 |
| `next/image` | Not used in codebase |
| `next/link` nested `<a>` | No instances found |
| `next.config.mjs` | No deprecated options |
| `useFormState` | Not used (renamed to `useActionState` in React 19) |
| Middleware | Exists at `frontend/middleware.ts`; no required Next 15 migration changes identified in this file |
| Route handlers | None in frontend |
| Fetch caching defaults | There is server-side fetch usage in `frontend/src/lib/services/serverApi.ts`, but it already sets `cache: "no-store"` explicitly |
| `next/dynamic` | Not used |
| `deleteCoachNote` startTransition | Direct async invocation from event handlers is supported; `startTransition` is optional, not a mandatory migration requirement |
