# Profile Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the Settings placeholder with a Profile page that lets users edit their info and view/delete AI coach notes.

**Architecture:** Server Component page fetches profile and coach notes. Client Component forms handle edits with Server Actions. Cards with preview for coach notes, expandable on click.

**Tech Stack:** Next.js 14 (App Router), Server Actions, CSS Modules, Supabase RLS

---

## Task 1: Add RLS Update Policy for Profiles

**Files:**
- Create: `backend/supabase/migrations/20260130200000_profiles_update_policy.sql`

**Step 1: Create migration file**

```sql
-- Allow users to update their own profile (except role)
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
```

**Step 2: Run migration in Supabase SQL Editor**

Copy the SQL above and run it in the Supabase SQL Editor.

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260130200000_profiles_update_policy.sql
git commit -m "feat: add RLS policy for profile updates"
```

---

## Task 2: Rename Settings to Profile Route

**Files:**
- Rename: `frontend/src/app/app/settings/` → `frontend/src/app/app/profile/`
- Modify: `frontend/src/app/app/layout.tsx:31`

**Step 1: Rename the directory**

```bash
mv frontend/src/app/app/settings frontend/src/app/app/profile
```

**Step 2: Update nav link in layout.tsx**

Change line 31 from:
```typescript
{ href: "/app/settings", label: "Settings" }
```
to:
```typescript
{ href: "/app/profile", label: "Profile" }
```

**Step 3: Verify navigation works**

Run: `cd frontend && npm run dev`
Navigate to http://localhost:3000/app and click "Profile" in nav.
Expected: Page loads at /app/profile

**Step 4: Commit**

```bash
git add frontend/src/app/app/profile frontend/src/app/app/layout.tsx
git commit -m "feat: rename settings to profile route"
```

---

## Task 3: Create Profile Types

**Files:**
- Create: `frontend/src/lib/types/profile.ts`

**Step 1: Create the types file**

```typescript
export interface UserProfile {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null; // ISO date string
  created_at: string;
  updated_at: string;
}

export interface CoachNote {
  id: string;
  session_id: string;
  notes: string;
  created_at: string;
  // Joined from practice_sessions
  session_subject?: string | null;
  session_duration?: number | null;
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/types/profile.ts
git commit -m "feat: add profile and coach note types"
```

---

## Task 4: Create Profile Server Actions

**Files:**
- Create: `frontend/src/app/app/profile/actions.ts`

**Step 1: Create the actions file**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateProfile(formData: FormData) {
  const supabase = createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const firstName = String(formData.get("first_name") ?? "").trim() || null;
  const lastName = String(formData.get("last_name") ?? "").trim() || null;
  const dateOfBirth = String(formData.get("date_of_birth") ?? "").trim() || null;

  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: firstName,
      last_name: lastName,
      date_of_birth: dateOfBirth,
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/app/profile");
  return { success: true };
}

export async function deleteCoachNote(noteId: string) {
  const supabase = createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("llm_coach_notes")
    .delete()
    .eq("id", noteId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/app/profile");
  return { success: true };
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/profile/actions.ts
git commit -m "feat: add profile update and coach note delete actions"
```

---

## Task 5: Create Profile Form Client Component

**Files:**
- Create: `frontend/src/app/app/profile/ProfileForm.tsx`

**Step 1: Create the form component**

```typescript
"use client";

import { Input, Label, FieldError } from "@/components/ui/Input";
import type { UserProfile } from "@/lib/types/profile";
import { useActionState } from "react";
import { updateProfile } from "./actions";
import styles from "./profile.module.css";

interface ProfileFormProps {
  profile: UserProfile;
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    async (_prev: { error?: string; success?: boolean } | null, formData: FormData) => {
      return updateProfile(formData);
    },
    null
  );

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.field}>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          value={profile.email ?? ""}
          disabled
          className={styles.disabledInput}
        />
        <p className={styles.hint}>Email cannot be changed</p>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <Label htmlFor="first_name">First Name</Label>
          <Input
            id="first_name"
            name="first_name"
            type="text"
            defaultValue={profile.first_name ?? ""}
            placeholder="Enter first name"
          />
        </div>

        <div className={styles.field}>
          <Label htmlFor="last_name">Last Name</Label>
          <Input
            id="last_name"
            name="last_name"
            type="text"
            defaultValue={profile.last_name ?? ""}
            placeholder="Enter last name"
          />
        </div>
      </div>

      <div className={styles.field}>
        <Label htmlFor="date_of_birth">Date of Birth</Label>
        <Input
          id="date_of_birth"
          name="date_of_birth"
          type="date"
          defaultValue={profile.date_of_birth ?? ""}
        />
      </div>

      {state?.error && <FieldError>{state.error}</FieldError>}
      {state?.success && <p className={styles.success}>Profile updated</p>}

      <button type="submit" className={styles.saveBtn} disabled={isPending}>
        {isPending ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/profile/ProfileForm.tsx
git commit -m "feat: add profile form client component"
```

---

## Task 6: Create Coach Notes Card Client Component

**Files:**
- Create: `frontend/src/app/app/profile/CoachNoteCard.tsx`

**Step 1: Create the card component**

```typescript
"use client";

import type { CoachNote } from "@/lib/types/profile";
import { useState, useTransition } from "react";
import { deleteCoachNote } from "./actions";
import styles from "./profile.module.css";

interface CoachNoteCardProps {
  note: CoachNote;
}

export function CoachNoteCard({ note }: CoachNoteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [deleted, setDeleted] = useState(false);

  const preview = note.notes.slice(0, 200);
  const hasMore = note.notes.length > 200;
  const displayText = expanded ? note.notes : preview + (hasMore ? "..." : "");

  const formattedDate = new Date(note.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  function handleDelete() {
    if (!confirm("Delete this coach note?")) return;
    startTransition(async () => {
      const result = await deleteCoachNote(note.id);
      if (result.success) {
        setDeleted(true);
      }
    });
  }

  if (deleted) return null;

  return (
    <div className={styles.noteCard}>
      <div className={styles.noteHeader}>
        <span className={styles.noteDate}>{formattedDate}</span>
        {note.session_subject && (
          <span className={styles.noteSubject}>{note.session_subject}</span>
        )}
      </div>
      <p className={styles.noteText}>{displayText}</p>
      <div className={styles.noteActions}>
        {hasMore && (
          <button
            type="button"
            className={styles.expandBtn}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
        <button
          type="button"
          className={styles.deleteBtn}
          onClick={handleDelete}
          disabled={isPending}
        >
          {isPending ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/profile/CoachNoteCard.tsx
git commit -m "feat: add coach note card component with expand/delete"
```

---

## Task 7: Create Profile Page Styles

**Files:**
- Create: `frontend/src/app/app/profile/profile.module.css`

**Step 1: Create the styles file**

```css
.wrap {
  display: grid;
  gap: 32px;
  max-width: 680px;
}

.title {
  margin: 0;
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 40px;
  letter-spacing: -0.04em;
  line-height: 1.02;
}

.section {
  display: grid;
  gap: 16px;
}

.sectionTitle {
  margin: 0;
  font-family: var(--pp-font-display), ui-serif, Georgia, serif;
  font-size: 22px;
  letter-spacing: -0.02em;
}

.card {
  border-radius: var(--pp-radius);
  border: 1px solid rgba(13, 13, 13, 0.10);
  background: #ffffff;
  box-shadow: var(--pp-shadow-soft);
  padding: 24px;
}

/* Form styles */
.form {
  display: grid;
  gap: 20px;
}

.field {
  display: grid;
  gap: 4px;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 500px) {
  .row {
    grid-template-columns: 1fr;
  }
}

.hint {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgba(13, 13, 13, 0.5);
}

.disabledInput {
  background: rgba(13, 13, 13, 0.04);
  color: rgba(13, 13, 13, 0.6);
}

.success {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-accent);
}

.saveBtn {
  justify-self: start;
  padding: 12px 24px;
  border-radius: 14px;
  border: none;
  background: var(--pp-accent);
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
}

.saveBtn:hover {
  opacity: 0.9;
}

.saveBtn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Coach notes styles */
.notesList {
  display: grid;
  gap: 16px;
}

.noteCard {
  border-radius: var(--pp-radius);
  border: 1px solid rgba(13, 13, 13, 0.10);
  background: #ffffff;
  box-shadow: var(--pp-shadow-soft);
  padding: 18px;
}

.noteHeader {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.noteDate {
  font-size: 13px;
  font-weight: 700;
  color: rgba(13, 13, 13, 0.7);
}

.noteSubject {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(116, 192, 68, 0.15);
  color: var(--pp-accent);
  font-weight: 600;
}

.noteText {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: rgba(13, 13, 13, 0.85);
  white-space: pre-wrap;
}

.noteActions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}

.expandBtn {
  padding: 0;
  border: none;
  background: none;
  font-size: 13px;
  font-weight: 650;
  color: var(--pp-accent);
  cursor: pointer;
}

.expandBtn:hover {
  text-decoration: underline;
}

.deleteBtn {
  padding: 0;
  border: none;
  background: none;
  font-size: 13px;
  font-weight: 650;
  color: var(--pp-danger);
  cursor: pointer;
}

.deleteBtn:hover {
  text-decoration: underline;
}

.deleteBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.emptyState {
  padding: 24px;
  text-align: center;
  color: rgba(13, 13, 13, 0.5);
  font-size: 14px;
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/profile/profile.module.css
git commit -m "feat: add profile page styles"
```

---

## Task 8: Update Profile Page

**Files:**
- Modify: `frontend/src/app/app/profile/page.tsx`

**Step 1: Replace the placeholder page with full implementation**

```typescript
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { UserProfile, CoachNote } from "@/lib/types/profile";
import { ProfileForm } from "./ProfileForm";
import { CoachNoteCard } from "./CoachNoteCard";
import styles from "./profile.module.css";

export default async function ProfilePage() {
  const supabase = createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch coach notes with session info
  const { data: notes } = await supabase
    .from("llm_coach_notes")
    .select(`
      id,
      session_id,
      notes,
      created_at,
      practice_sessions (
        subject,
        duration_seconds
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const userProfile: UserProfile = profile ?? {
    id: user.id,
    email: user.email ?? null,
    first_name: null,
    last_name: null,
    date_of_birth: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const coachNotes: CoachNote[] = (notes ?? []).map((n) => ({
    id: n.id,
    session_id: n.session_id,
    notes: n.notes,
    created_at: n.created_at,
    session_subject: (n.practice_sessions as { subject?: string } | null)?.subject ?? null,
    session_duration: (n.practice_sessions as { duration_seconds?: number } | null)?.duration_seconds ?? null,
  }));

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Profile</h1>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Your Information</h2>
        <div className={styles.card}>
          <ProfileForm profile={userProfile} />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Coach Notes</h2>
        {coachNotes.length === 0 ? (
          <div className={styles.emptyState}>
            No coach notes yet. Complete a practice session with AI coaching enabled to get feedback.
          </div>
        ) : (
          <div className={styles.notesList}>
            {coachNotes.map((note) => (
              <CoachNoteCard key={note.id} note={note} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
```

**Step 2: Verify the page works**

Run: `cd frontend && npm run dev`
Navigate to http://localhost:3000/app/profile
Expected: Profile form displays with user data, coach notes section shows

**Step 3: Commit**

```bash
git add frontend/src/app/app/profile/page.tsx
git commit -m "feat: implement profile page with form and coach notes"
```

---

## Task 9: Clean Up and Final Testing

**Files:**
- Delete: `frontend/src/app/app/placeholder.module.css` (if no longer used)

**Step 1: Check if placeholder.module.css is still used**

```bash
grep -r "placeholder.module.css" frontend/src/app/app/
```

If only used by drills and history pages (which are also placeholders), leave it. Otherwise delete.

**Step 2: Run lint**

```bash
cd frontend && npm run lint
```

Expected: No errors

**Step 3: Run build**

```bash
cd frontend && npm run build
```

Expected: Build succeeds

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: cleanup after profile page implementation"
```

---

## Summary

| Task | Description |
|------|-------------|
| 1 | Add RLS update policy for profiles |
| 2 | Rename settings → profile route |
| 3 | Create profile types |
| 4 | Create server actions |
| 5 | Create profile form component |
| 6 | Create coach note card component |
| 7 | Create profile page styles |
| 8 | Update profile page |
| 9 | Clean up and final testing |
