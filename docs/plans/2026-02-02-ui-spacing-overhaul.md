# UI Spacing Overhaul Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Improve spacing and breathing room in the History Modal, Self-Practice Results page, and ChatInterface components.

**Architecture:** Expand container max-widths from 700-800px to 900-1000px, increase internal padding from 24px to 32-40px, improve markdown typography with better line-heights and margins, and make the chat interface taller.

**Tech Stack:** CSS Modules, CSS custom properties (--pp-* design tokens)

---

### Task 1: Expand ConversationModal Container

**Files:**
- Modify: `frontend/src/components/history/ConversationModal.module.css`

**Step 1: Update modal sizing and padding**

```css
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 2rem;
}

.modal {
  width: 100%;
  max-width: 960px;
  max-height: 90vh;
  background: var(--pp-bg);
  border-radius: var(--pp-radius);
  box-shadow: var(--pp-shadow);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.5rem 2rem;
  border-bottom: 1px solid var(--pp-border);
  background: var(--pp-surface);
}

.title {
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0;
  color: var(--pp-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
  font-size: 0.875rem;
  color: var(--pp-text-muted);
}

.body {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--pp-bg);
  padding: 1.5rem 2rem;
}
```

**Step 2: Verify visually**

Run: `cd frontend && npm run dev`
Open: http://localhost:3000/app/history
Click on a conversation and verify the modal is wider with more padding.

**Step 3: Commit**

```bash
git add frontend/src/components/history/ConversationModal.module.css
git commit -m "style(modal): expand conversation modal width and padding"
```

---

### Task 2: Improve ChatInterface Spacing

**Files:**
- Modify: `frontend/src/components/coach/ChatInterface.module.css`

**Step 1: Update container and message spacing**

```css
.container {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 720px;
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-radius);
  background: var(--pp-surface);
  overflow: hidden;
}

.messagesContainer {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.message {
  display: flex;
  max-width: 85%;
}

.messageContent {
  padding: 1rem 1.25rem;
  border-radius: var(--pp-radius-sm);
  line-height: 1.7;
}

.inputArea {
  border-top: 1px solid var(--pp-border);
  padding: 1.25rem 2rem;
  background: var(--pp-bg);
}

.inputForm {
  display: flex;
  gap: 0.75rem;
}

.input {
  flex: 1;
  padding: 0.875rem 1.25rem;
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-radius-sm);
  background: var(--pp-surface);
  color: var(--pp-text);
  font-size: 0.9375rem;
}

.sendButton {
  padding: 0.875rem 1.5rem;
  background: var(--pp-accent);
  color: #ffffff;
  border: none;
  border-radius: var(--pp-radius-sm);
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s;
}

.meta {
  display: flex;
  justify-content: space-between;
  margin-top: 0.75rem;
  font-size: 0.8125rem;
  color: var(--pp-text-muted);
}
```

**Step 2: Verify visually**

Open the history modal or self-practice transcript page and check:
- Chat container is taller (720px)
- Messages have more breathing room
- Input area feels less cramped

**Step 3: Commit**

```bash
git add frontend/src/components/coach/ChatInterface.module.css
git commit -m "style(chat): improve chat interface spacing and height"
```

---

### Task 3: Improve Markdown/Coach Notes Typography

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/transcript.module.css`

**Step 1: Update coach notes typography**

Find the `.coachNotes` section (around line 519-580) and replace with:

```css
/* Coach Notes */
.coachNotes {
  font-size: 15px;
  color: var(--pp-text);
  line-height: 1.8;
}

.coachNotes p {
  margin: 0 0 1.25rem 0;
}

.coachNotes p:last-child {
  margin-bottom: 0;
}

.coachNotes strong {
  font-weight: 700;
  color: var(--pp-text);
}

.coachNotes em {
  font-style: italic;
}

.coachNotes ol,
.coachNotes ul {
  margin: 0 0 1.25rem 0;
  padding-left: 1.75rem;
}

.coachNotes ol {
  list-style-type: decimal;
}

.coachNotes ul {
  list-style-type: disc;
}

.coachNotes li {
  margin: 0 0 0.625rem 0;
  line-height: 1.7;
}

.coachNotes li:last-child {
  margin-bottom: 0;
}

.coachNotes h1,
.coachNotes h2,
.coachNotes h3 {
  font-weight: 800;
  color: var(--pp-text);
  margin: 1.5rem 0 0.75rem 0;
  line-height: 1.3;
}

.coachNotes h1:first-child,
.coachNotes h2:first-child,
.coachNotes h3:first-child {
  margin-top: 0;
}

.coachNotes h1 {
  font-size: 1.375rem;
}

.coachNotes h2 {
  font-size: 1.125rem;
}

.coachNotes h3 {
  font-size: 1rem;
}

.coachNotes blockquote {
  margin: 1.25rem 0;
  padding: 1rem 1.5rem;
  border-left: 4px solid var(--pp-accent);
  background: var(--pp-bg-subtle);
  border-radius: 0 var(--pp-radius-sm) var(--pp-radius-sm) 0;
}

.coachNotes blockquote p {
  margin: 0;
}

.coachNotes code {
  font-family: ui-monospace, monospace;
  font-size: 0.875em;
  background: var(--pp-bg-subtle);
  padding: 0.2em 0.4em;
  border-radius: 4px;
}
```

**Step 2: Verify visually**

Generate coach notes on the transcript page and verify:
- Paragraphs have more spacing between them
- Lists are indented properly with good spacing
- Headers have clear hierarchy with breathing room

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/transcript.module.css
git commit -m "style(coach): improve coach notes typography and spacing"
```

---

### Task 4: Expand Self-Practice Results Page Container

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/transcript.module.css`

**Step 1: Update container and card widths**

Find and update these rules at the top of the file:

```css
.container {
  min-height: calc(100vh - 200px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 2rem;
}

/* Stats Grid */
.statsGrid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  width: 100%;
  max-width: 960px;
  margin-bottom: 40px;
}

.statCard {
  padding: 24px;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  box-shadow: var(--pp-shadow-soft);
  text-align: center;
}

/* Main Card */
.card {
  width: 100%;
  max-width: 960px;
  border-radius: var(--pp-radius);
  border: 1px solid var(--pp-border);
  background: var(--pp-surface);
  box-shadow: var(--pp-shadow-soft);
  overflow: hidden;
}

.cardHeader {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px 32px;
  border-bottom: 1px solid var(--pp-border);
  background: var(--pp-bg-subtle);
}

.cardBody {
  padding: 32px;
}
```

**Step 2: Update actions section**

```css
.actions {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 40px;
  width: 100%;
  max-width: 960px;
}
```

**Step 3: Verify visually**

Complete a practice session and check the transcript page:
- Content uses more of the screen width
- Cards have more internal padding
- Stats grid feels more spacious

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/transcript.module.css
git commit -m "style(transcript): expand page width and card padding"
```

---

### Task 5: Add Markdown Styles to ChatInterface Messages

**Files:**
- Modify: `frontend/src/components/coach/ChatInterface.module.css`

**Step 1: Add markdown styles for assistant messages**

Add these styles at the end of the file:

```css
/* Markdown in messages */
.messageContent p {
  margin: 0 0 0.75rem 0;
}

.messageContent p:last-child {
  margin-bottom: 0;
}

.messageContent strong {
  font-weight: 600;
}

.messageContent em {
  font-style: italic;
}

.messageContent ul,
.messageContent ol {
  margin: 0.5rem 0;
  padding-left: 1.5rem;
}

.messageContent li {
  margin-bottom: 0.375rem;
}

.messageContent li:last-child {
  margin-bottom: 0;
}

.messageContent h1,
.messageContent h2,
.messageContent h3 {
  font-weight: 700;
  margin: 1rem 0 0.5rem 0;
  line-height: 1.3;
}

.messageContent h1:first-child,
.messageContent h2:first-child,
.messageContent h3:first-child {
  margin-top: 0;
}

.messageContent h1 {
  font-size: 1.125rem;
}

.messageContent h2 {
  font-size: 1rem;
}

.messageContent h3 {
  font-size: 0.9375rem;
}

.messageContent code {
  font-family: ui-monospace, monospace;
  font-size: 0.875em;
  background: rgba(0, 0, 0, 0.1);
  padding: 0.15em 0.35em;
  border-radius: 4px;
}

.message[data-role="user"] .messageContent code {
  background: rgba(255, 255, 255, 0.2);
}

.messageContent blockquote {
  margin: 0.75rem 0;
  padding: 0.5rem 1rem;
  border-left: 3px solid var(--pp-accent);
  background: var(--pp-bg-subtle);
  border-radius: 0 4px 4px 0;
}

.message[data-role="user"] .messageContent blockquote {
  border-left-color: rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.1);
}
```

**Step 2: Verify visually**

Chat with the coach and verify markdown renders nicely in both user and assistant messages.

**Step 3: Commit**

```bash
git add frontend/src/components/coach/ChatInterface.module.css
git commit -m "style(chat): add markdown typography styles for messages"
```

---

### Task 6: Mobile Responsive Adjustments

**Files:**
- Modify: `frontend/src/components/history/ConversationModal.module.css`
- Modify: `frontend/src/components/coach/ChatInterface.module.css`

**Step 1: Add mobile styles to ConversationModal**

Add at the end of ConversationModal.module.css:

```css
@media (max-width: 768px) {
  .overlay {
    padding: 1rem;
  }

  .modal {
    max-width: 100%;
    max-height: 95vh;
  }

  .header {
    padding: 1rem 1.25rem;
  }

  .title {
    font-size: 1.0625rem;
  }

  .body {
    padding: 1rem 1.25rem;
  }
}
```

**Step 2: Add mobile styles to ChatInterface**

Add at the end of ChatInterface.module.css:

```css
@media (max-width: 768px) {
  .container {
    max-height: 500px;
    border-radius: var(--pp-radius-sm);
  }

  .messagesContainer {
    padding: 1rem 1.25rem;
    gap: 1rem;
  }

  .messageContent {
    padding: 0.75rem 1rem;
  }

  .inputArea {
    padding: 1rem 1.25rem;
  }

  .input {
    padding: 0.75rem 1rem;
  }

  .sendButton {
    padding: 0.75rem 1rem;
  }
}
```

**Step 3: Verify on mobile viewport**

Use browser devtools to test at 375px width. Ensure everything is usable.

**Step 4: Commit**

```bash
git add frontend/src/components/history/ConversationModal.module.css frontend/src/components/coach/ChatInterface.module.css
git commit -m "style: add mobile responsive adjustments for modal and chat"
```

---

### Task 7: Final Review and Cleanup

**Step 1: Visual review checklist**

Open the app and verify:
- [ ] History modal is wider (960px) with generous padding
- [ ] Chat interface is taller (720px) with better message spacing
- [ ] Coach notes have clear typography hierarchy
- [ ] Self-practice results page uses more screen width
- [ ] Mobile view (375px) is usable

**Step 2: Run lint**

```bash
cd frontend && npm run lint
```

Fix any lint errors if they appear.

**Step 3: Final commit (if any fixes needed)**

```bash
git add -A
git commit -m "style: final cleanup for spacing overhaul"
```
