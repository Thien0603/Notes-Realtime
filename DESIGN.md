---
name: QuietDesk
description: Quiet, high-craft real-time collaborative knowledge workspace with Vietnamese-first typography and effortless CRDT sync telemetry.
colors:
  primary: "#2554C7"
  primary-hover: "#1D44A5"
  primary-dark: "#5B87F7"
  primary-soft: "#EAF0FC"
  canvas-light: "#FAF9F6"
  rail-light: "#F2F0EB"
  surface-light: "#FFFFFF"
  ink-primary-light: "#18181B"
  ink-secondary-light: "#52525B"
  ink-muted-light: "#71717A"
  border-light: "#E4E2DC"
  canvas-dark: "#16181D"
  rail-dark: "#111315"
  surface-dark: "#1E2128"
  ink-primary-dark: "#ECEEF2"
  ink-secondary-dark: "#9AA1AE"
  ink-muted-dark: "#6F7785"
  border-dark: "#2A2E37"
  status-synced: "#15803D"
  status-synced-dark: "#34D399"
  status-offline: "#B45309"
  status-offline-dark: "#FBBF24"
  status-danger: "#B91C1C"
  status-danger-dark: "#F87171"
typography:
  headline:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: "0em"
  reading-serif:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.72
    letterSpacing: "0em"
  label:
    fontFamily: "Be Vietnam Pro, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "14px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-secondary-light}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  input-field:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  note-card:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.lg}"
    padding: "20px"
  tag-chip:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: QuietDesk

## Overview

**Creative North Star: "The Quiet Study Desk"**

QuietDesk is an Operate-and-Read personal & team knowledge workspace designed for professionals, writers, and engineering teams who spend hours drafting, organizing, and co-editing documents. Unlike bloated rich-text tools wrapped in heavy card frames or generic SaaS templates with neon gradients, this interface recedes behind the user's words. It feels like a clean architectural desk: warm mineral paper in daylight, deep calm graphite at night, crisp hairline dividers, and silent real-time telemetry tucked cleanly at the edge of perception.

Every visual decision prioritizes reading endurance, Vietnamese diacritic legibility, keyboard-first speed (`Ctrl+K` command palette, `/` slash blocks), and unmistakable system state clarity (synced, syncing, offline local-first, or password-locked).

**Key Characteristics:**
- **Restrained Tonal Surfaces:** Warm stone-ivory (`#FAF9F6`) and deep graphite (`#16181D`) replace harsh `#FFFFFF`/`#000000` contrast to eliminate eye strain during long study sessions.
- **Zero-Chrome Writing Surface:** No persistent bulky editor toolbars or decorative card headers around the document; formatting appears contextually on selection or `/` command.
- **Tactile Telemetry:** Live CRDT presence avatars and sync status pills communicate real-time state within 150ms without modal interruptions.
- **Structural Responsiveness:** Desktop 3-region workspace collapses gracefully into a single-focus canvas with slide-over navigation and bottom-sheet quick actions on mobile.

---

## Colors

The palette uses a **Restrained** strategy: neutral paper/graphite surfaces tinted slightly warm (Light) or cool-slate (Dark), paired with a single authoritative Cobalt Ink accent and semantic status tones.

### Primary
- **Cobalt Ink** (`#2554C7` light / `#5B87F7` dark): Used exclusively for primary actions (`New Note`, `Save`), active navigation states, text selection highlights, and keyboard focus rings.
- **Cobalt Ink Hover** (`#1D44A5` light): Pressed/hover state for primary buttons.
- **Cobalt Wash** (`#EAF0FC` light / `rgba(91, 135, 247, 0.14)` dark): Subtle tint for active sidebar items, selected command palette rows, and soft tag chips.

### Neutral (Light Mode)
- **Mineral Canvas** (`#FAF9F6`): Main editor backdrop and reading surface; reduces glare compared to pure white.
- **Study Rail** (`#F2F0EB`): Left navigation rail and secondary panels, creating surface separation without heavy borders.
- **Pure Sheet** (`#FFFFFF`): Note cards in dashboard grid, floating popovers, and the `Ctrl+K` command palette.
- **Charcoal Ink** (`#18181B`): Primary headings and body prose (contrast ratio >14:1 on Mineral Canvas).
- **Slate Muted** (`#52525B`) & **Ash Hint** (`#71717A`): Metadata, timestamps, placeholders, and secondary icons.
- **Hairline Stone** (`#E4E2DC`): 1px structural dividers, subtle card borders, and table hairlines.

### Neutral (Dark Mode)
- **Graphite Canvas** (`#16181D`): Main writing and reading surface at night.
- **Obsidian Rail** (`#111315`): Left navigation sidebar and auxiliary drawers.
- **Elevated Slate** (`#1E2128`): Floating dialogs, note cards, bubble menus, and command palette.
- **Chalk Ink** (`#ECEEF2`): Primary prose and headings (softened off-white to prevent halation).
- **Cool Ash** (`#9AA1AE`) & **Dim Graphite** (`#6F7785`): Metadata, timestamps, and subtle hints.
- **Slate Hairline** (`#2A2E37`): 1px structural dividers and card outlines.

### Semantic Status
- **Pine Synced** (`#15803D` light / `#34D399` dark): Live WebSocket/CRDT connected & persisted indicator.
- **Amber Offline** (`#B45309` light / `#FBBF24` dark): Offline IndexedDB local-draft mode & pending sync badges.
- **Crimson Lock** (`#B91C1C` light / `#F87171` dark): Password-protected lock state, Trash permanent delete, and validation errors.

### Named Rules
**The 8% Accent Rule.** Cobalt Ink (`#2554C7` / `#5B87F7`) occupies no more than 8% of any viewport. Inactive icons, secondary buttons, and decorative borders remain strictly neutral so primary actions and active states scan instantly.

**The No-Pure-Black Rule.** Never use `#000000` for dark surfaces or `#FFFFFF` text on `#000000` backgrounds. Warm/cool off-blacks (`#111315`, `#16181D`) preserve depth perception and prevent eye fatigue.

---

## Typography

**UI & Editor Sans:** `Be Vietnam Pro` (fallback: `ui-sans-serif, system-ui, sans-serif`) — Chosen specifically for superior Vietnamese diacritic balance (stacked tone marks like `ậ`, `ễ`, `ộ` remain crisp at `12px–14px`) and clean geometric legibility.
**Optional Reading Serif:** `Literata` (fallback: `Georgia, serif`) — Available as a per-user/per-note "Reading Mode" toggle for long-form lecture notes and essays.
**Code & Telemetry Mono:** `JetBrains Mono` (fallback: `ui-monospace, monospace`) — Used for fenced code blocks, inline code, `Ctrl+K` shortcut badges, and sync latency readouts.

**Character:** Calm, crisp, and academic. Uses a tight `1.15–1.2` modular scale rather than exaggerated marketing display jumps so note titles, headings, and body prose stay scannable together.

### Hierarchy
- **Note Title / Page Headline** (`700`, `1.75rem` / `28px`, line-height `1.25`, tracking `-0.02em`): Top of the note editor and dashboard page headers.
- **Editor H2 / Section Title** (`600`, `1.25rem` / `20px`, line-height `1.35`, tracking `-0.01em`): Major note sections and dialog headers.
- **Card Title / Sidebar Group** (`600`, `1.125rem` / `18px` cards; `0.9375rem` / `15px` list rows, line-height `1.35`): Note card titles and notebook headers.
- **Body Prose** (`400`, `1rem` / `16px`, line-height `1.65`, tracking `0em`, max-width `70ch`): Main note editor text; supports user density scaling (`small: 14px`, `normal: 16px`, `large: 18px`).
- **Label / Micro Telemetry** (`600`, `0.75rem` / `12px`, line-height `1.2`, tracking `0.02em`): Tag chips, sync status pills, keyboard shortcut hints, and timestamps.

### Named Rules
**The 70ch Measure Rule.** Long-form note prose inside the editor canvas is constrained to `max-width: 70ch` centered within the reading pane, regardless of monitor width, ensuring optimal saccade length.

---

## Layout

TDTU Notes v2 uses a **3-zone adaptive workspace** built on a `4px` base grid (`4px`, `8px`, `16px`, `24px`, `40px`):

1. **Navigation Rail (`248px` fixed on Desktop, collapsible to `0px` in Focus Mode):**
   - Workspace switcher & user avatar, primary quick trigger (`Ctrl+K` Search / Command), core views (`All Notes`, `Pinned`, `Shared with me`, `Trash`), collapsible `Folders`, and color-coded `Tags`.
2. **Note Index / Dashboard (`100%` fluid grid on Dashboard; optional `280px` split list on Desktop):**
   - Dashboard Grid uses CSS Grid `repeat(auto-fill, minmax(280px, 1fr))` with `16px` (`--spacing-md`) gaps. List mode switches to crisp single-line/two-line rows with metadata aligned on the right (`tabular-nums`).
3. **Editor Canvas (Flex-1 fluid container with centered `70ch` prose column):**
   - Top slim utility bar (`48px` height): breadcrumb (`Folder / Note Title`), live Sync & Presence pill, Share button, Lock toggle, Version History, and Overflow menu (`Export MD/PDF`, `Delete`).
   - Generous breathing room (`40px` top padding, `120px` bottom scroll padding so the last typed line never sits jammed at the bottom edge).

### Responsive Breakpoints
- **Mobile (`< 768px`):** Navigation Rail converts to an off-canvas slide-over drawer (`280px`) triggered from the top-left menu icon; editor utility actions collapse cleanly into a bottom/overflow sheet; touch targets minimum `44px × 44px`.
- **Tablet (`768px – 1023px`):** Collapsible rail overlays or toggles beside the canvas; Dashboard displays 2-column grid.
- **Desktop (`>= 1024px`):** Persistent `248px` rail + full grid (`3–4` columns) or centered `70ch` editor with optional `320px` right inspector drawer (Version History / Share / Attachments).

---

## Elevation & Depth

This system relies primarily on **Tonal Layering + 1px Hairline Borders** rather than heavy drop shadows. Surfaces are flat at rest; shadows appear strictly on floating layers (Command Palette, Slash Menu, Bubble Toolbar, Popovers) and subtle hover lift.

### Shadow Vocabulary
- **Flat Surface (Resting Cards, Sidebars):** `box-shadow: none`, separated by `1px solid` hairline (`#E4E2DC` light / `#2A2E37` dark).
- **Card Hover Lift:** `0 6px 20px rgba(24, 24, 27, 0.06)` (light) / `0 8px 24px rgba(0, 0, 0, 0.35)` (dark).
- **Floating Overlay (Slash Menu, Bubble Bar, Dropdowns):** `0 10px 30px rgba(24, 24, 27, 0.10), 0 1px 3px rgba(24, 24, 27, 0.06)` (light) / `0 12px 32px rgba(0, 0, 0, 0.50)` (dark).
- **Command Palette (`Ctrl+K` Dialog):** `0 24px 64px rgba(24, 24, 27, 0.18)` with subtle `rgba(24, 24, 27, 0.25)` backdrop scrim (`backdrop-filter: blur(4px)`).

### Named Rules
**The Flat-By-Default Rule.** Notes, sidebars, and toolbars never cast ambient shadows at rest. Depth is communicated by stepping surface tones (`#F2F0EB` → `#FAF9F6` → `#FFFFFF`) and `1px` hairlines.

---

## Shapes

A restrained, architectural corner language keeps dense workspaces calm:
- **Micro Badges & `<kbd>` Hints (`4px`):** Shortcut pills (`⌘K`, `Esc`) and inline code spans.
- **Interactive Controls (`6px`):** Buttons, form inputs, sidebar nav items, dropdown rows, and slash-command items.
- **Cards, Drawers & Floating Menus (`10px – 14px`):** Note cards (`14px`), editor inline callouts & image frames (`10px`), Command Palette modal (`14px`).
- **Status Pills & Tag Chips (`9999px`):** Sync status pill, collaborator avatar rings, and label tags.

---

## Components

Every interactive component implements complete states: `default`, `hover`, `focus-visible` (`2px solid` Cobalt Ink outline with `2px` offset), `active`, `disabled` (`opacity: 0.48`), and `loading` (skeleton shimmer, never centered full-page spinners).

### Buttons
- **Shape:** Subtle architectural corners (`6px` radius).
- **Primary:** Solid Cobalt Ink (`#2554C7` light / `#5B87F7` dark), white text, `8px 16px` padding, `600` weight. Transition `150ms cubic-bezier(0.2, 0, 0, 1)`.
- **Secondary / Outline:** Transparent or Pure Sheet background with `1px` Hairline Stone border (`#E4E2DC`), Charcoal Ink text; shifts background to `#F2F0EB` on hover.
- **Ghost / Icon Button:** Transparent at rest, `32px × 32px` (desktop) / `44px × 44px` (mobile touch), reveals subtle surface fill on hover.
- **Destructive:** Crimson Lock (`#B91C1C`) fill only on final confirmation actions (e.g., "Delete Forever"); otherwise ghost red text on hover.

### Tag Chips & Status Badges
- **Style:** Pill (`9999px` radius), `4px 10px` padding, `12px` `600`-weight label, crisp `6px` colored dot or `12px` stroke icon (never raw emoji).
- **Color Coding:** User tags support 6 curated muted pastel pairs (Cobalt, Sage, Amber, Rose, Plum, Slate) with verified WCAG AA text contrast in both Light and Dark modes.

### Note Cards (Dashboard Grid)
- **Corner Style:** `14px` radius (`--rounded-lg`).
- **Background:** Pure Sheet (`#FFFFFF` light) / Elevated Slate (`#1E2128` dark) with `1px` hairline border.
- **Pinned Treatment:** Subtle `2px` top accent indicator or crisp tilted pin icon in top-right; no loud full-yellow Bootstrap borders.
- **Locked Note Card:** Shows clean blurred/shielded lock placeholder (`Encrypted / Locked Note`) instead of leaking excerpt text.
- **Internal Padding:** `20px` (`16px` on compact mobile).

### Inputs & Search Fields
- **Style:** `6px` radius, `1px` border (`#E4E2DC` / `#2A2E37`), `10px 12px` padding.
- **Focus:** Border shifts to Cobalt Ink (`#2554C7`) with soft `3px` translucent focus halo (`rgba(37, 84, 199, 0.16)`).

### Signature Component: Command Palette (`Ctrl+K`)
- **Behavior:** Centered floating overlay (`max-width: 580px`, `14px` radius), instant fuzzy filtering across Note Titles, Content, Folders, Tags, and App Actions (`Toggle Dark Mode`, `New Note`, `Export Markdown`).
- **Keyboard Navigation:** `↑`/`↓` highlight row with Cobalt Wash (`#EAF0FC`), `Enter` executes, `Esc` closes in `120ms`.

### Signature Component: Live Sync & Presence Bar
- **Behavior:** Compact `28px`-tall pill in the editor header showing stacked collaborator avatar circles (with live cursor color ring) + single-word/short status (`Đã đồng bộ`, `Đang lưu...`, `Ngoại tuyến — lưu cục bộ`) paired with a `6px` status dot. Clicking opens live collaborator list & connection diagnostics.

### Signature Component: Slash Command Menu (`/`) & Bubble Bar
- **Behavior:** Typing `/` on an empty line or anywhere opens a compact `260px`-wide floating popover listing block types (`Tiêu đề 1–3`, `Danh sách việc cần làm`, `Khối code`, `Ghi chú nổi bật / Callout`, `Bảng`, `Chèn ảnh`) with keyboard filtering. Selecting text reveals a slim horizontal Bubble Bar (`Bold`, `Italic`, `Strike`, `Code`, `Link`, `Highlight`).

---

## Do's and Don'ts

### Do:
- **Do** use crisp `1.5px`-stroke vector SVG icons (e.g., Lucide) consistently across navigation, cards, tags, and status indicators.
- **Do** keep editor transitions between `120ms` and `200ms` (`cubic-bezier(0.2, 0, 0, 1)`) so typing, opening `Ctrl+K`, and switching notes feel instantaneous.
- **Do** show inline skeleton placeholders (`2–3` subtle pulse lines) while loading a note or version history rather than blocking spinners.
- **Do** design rich, helpful empty states (e.g., "Chưa có ghi chú nào trong thư mục này — nhấn `N` hoặc `/new` để bắt đầu").
- **Do** support full keyboard accessibility (`Tab`, `Esc`, `Ctrl+K`, `Ctrl+S` manual snapshot, `Ctrl+\` toggle sidebar).

### Don't:
- **Don't** put raw Unicode emojis (`📝`, `🤝`, `🏷️`, `🔒`, `✏️`) inside UI buttons, card headers, nav links, or status badges; keep UI chrome crisp and iconic (emojis belong inside user-written note content only).
- **Don't** wrap the note editor inside a Bootstrap/boxy card with a colored header ("✏️ Sửa Ghi chú"); the entire right pane is the clean writing canvas.
- **Don't** use generic Bootstrap blue (`#0d6efd`), heavy drop shadows at rest, or `!important` CSS hacks to force Dark Mode on third-party widgets.
- **Don't** force page reloads (`location.reload()`) on image upload, search, pin toggle, or delete; every mutation updates optimistically and syncs silently.
- **Don't** reach for full-screen modals when a slide-over inspector drawer or inline popover keeps the user in flow.
