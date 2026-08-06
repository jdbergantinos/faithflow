# Handoff: Church App — "Afterglow"

## Overview
A member-first church app for **Grace Fellowship** with a staff/admin side. "Afterglow" is a bold, youthful, **neon-dark** direction: deep royal-blue gradients on near-black navy, a lime-green "live/now" accent, Space Grotesk type. Members get Home, Watch (sermons), Groups, Events, Giving, and a profile; staff get an admin dashboard (attendance, giving, groups, content).

## About the Design Files
The bundled file is a **design reference created in HTML** — a prototype of the intended look and behavior, **not production code to copy directly**. Recreate these designs in the target codebase using its framework, component library, and patterns; wire to the real data/auth model. Match the visual spec below.

`Church App Afterglow (all screens).dc.html` groups everything by section id:
- `#1a` **Desktop** home (left-rail web-app shell)
- `#2a` **Mobile**: Home, Watch, Groups
- `#2b` **Member screens**: Events & sign-up, Give, Sermon player, Me/profile
- `#3a` **Staff/Admin** dashboard (desktop)

Open the file in a browser and inspect with dev tools for exact values.

## Fidelity
**High-fidelity.** Colors, type, spacing, and layout are specified below. Sample content (Elevate Night, "Made for More", building fund ₱312k/₱500k, attendance 842, etc.) is placeholder-realistic — replace with live data.

## Global shell
**Desktop** (`#1a`, `#3a`): 244px left sidebar `#050f1e` (brand tile with glow, member nav, a **STAFF** group with Admin/Insights/Content, user card pinned bottom). Content area on `#071426`. Top header (66px) with search field + primary **Give** (member) / **New post** (admin) button and a bell with lime dot. Active nav item = royal-blue gradient pill with glow shadow.

**Mobile** (`#2a`, `#2b`): dark status bar; fixed **bottom tab bar** (Home / Watch / Groups / Me) on `#071426`, active item `#5b9bff` + filled icon; inactive `#435a78`. Screen padding 16–20px.

## Screens

### Desktop home (`#1a`)
Two-column content (`1.7fr / 1fr`):
- **Hero** — royal-blue gradient card (`120deg, #004a94 → #0060c4 → #2a8fe6`) with radial white highlight, lime live-dot + "LIVE WEDNESDAY · 7:00 PM", huge "Elevate Night" (44px/700, `-.03em`), subcopy, "Set reminder" (dark) + "Details" (glass) buttons.
- **Quick actions** — 4 cards (Give, Groups, Events, Connect): icon tile + label.
- **Keep watching** — 2-up sermon tiles with play glyph, "EP · 04" lime chip.
- **Right column** — Your group (meets-tonight lime chip, open chat), Building fund (₱312k/₊₅₀₀k progress bar `#004a94→#4cc9ff`, Give now), Upcoming list (date blocks).

### Mobile Home (`#2a`)
Greeting header + avatar; hero (same gradient, "Elevate Night", set reminder); 4 quick-action pills (`.qa` cards); "Keep watching" wide tile.

### Mobile Watch (`#2a`)
Title + filter chips (Latest active / Series / Worship / Saved); large featured video tile with "NEW" lime chip; list of sermon rows (thumb + title + series).

### Mobile Groups (`#2a`)
"Your groups" card (Worship Team, member avatars, Open) + "Find your circle" list (Young Adults, Bible Study 101, Prayer Warriors) with icon tiles and arrow.

### Events & sign-up (`#2b`)
Tabs (Upcoming / Registered / Past); **featured** event card (gradient, "Youth Summer Camp", lime **Sign up** + "8 spots left"); date-block event rows.

### Give (`#2b`)
Fund selector (Tithe active / Building / Missions); big amount display (₱1,000); quick-amount chips; "Make it monthly" toggle; sticky **Give ₱1,000** gradient button.

### Sermon player (`#2b`)
Collapse/▾ header; square gradient artwork with big play; series eyebrow (lime) + title + speaker; scrub bar (`#004a94→#4cc9ff`) with timecodes; transport row (shuffle, back, play/pause FAB, forward, bookmark).

### Me / profile (`#2b`)
Centered avatar (glow) + name + "Member since 2024"; 3 stat cards (Check-ins 28 lime / Groups 3 blue / Given ₱12k cyan); settings list (Edit profile, Giving history, Notifications, Settings).

### Staff / Admin (`#3a`)
Admin nav active; header with Week/Month/Year toggle + New post. **4 KPI cards** (Weekend attendance 842 ▲, Giving ₱214k ▲, Active groups 37, New this month 23 — deltas in lime). **Attendance & giving** grouped bar chart (8 weeks, attendance blue / giving green, current week highlighted `#4cc9ff`/`#b8ff4c`). **Needs approval** list (badge 3) + **This Sunday** readiness checklist.

## Interactions & Behavior
- Sidebar/bottom-tab routing; active = royal-blue gradient (desktop) / `#5b9bff` fill (mobile).
- Watch: filter chips scope the list; tapping a sermon opens the player (`#2b`); progress persists per sermon.
- Give: fund + amount + monthly toggle → confirm; recurring creates a schedule. Building-fund progress reflects totals.
- Events: tabs switch scope; Sign up registers the member and decrements spots.
- Groups: Open enters group (chat/details); "Find your circle" → join flow.
- Player: play/pause, ±skip, scrub, bookmark, shuffle within series.
- Admin: date-range toggle re-scopes KPIs + chart; approvals open review; "New post" publishes content/announcements.
- Empty/encouraging states are first-class (keep the copy).
- Hover (desktop): nav lightens, buttons brighten ~6–8%, cards lift subtly. `transition: 150ms ease`.

## Responsive behavior
- `<768px`: bottom tab bar + stacked single-column; hero/quick-actions full width; admin KPIs 2×2, chart scrolls. Hit targets ≥44px.
- `768–1024px`: sidebar may collapse to icon rail; two-column grids collapse toward one column.
- `≥1024px`: full 244px sidebar + multi-column layout.

## State Management
- `currentUser` `{ name, role: 'member'|'staff'|'admin', memberSince, groups[] }`; `activeRoute`.
- `sermons[]` `{ id, title, series, speaker, durationSec, thumb, progressSec, isNew }`.
- `groups[]` `{ id, name, schedule, room, memberCount, meetsToday }`.
- `events[]` `{ id, title, date, location, capacity, going, registered }`.
- `giving` `{ funds[], selectedFund, amount, recurring, buildingFund:{raised,goal}, yearTotal }`.
- Admin metrics `{ attendance[], giving[], activeGroups, newThisMonth, approvals[], sundayReadiness }` scoped by `range: week|month|year`.

## Design Tokens
**Colors**
- Base navy `#071426`; deep base `#030814`/`#050f1e`; surface card `#0d1f38`; border `#1c3454`/`#14263f`/`#12233b`; inner well `#0a1a30`.
- Text: primary `#eef4ff`; body `#c3d4ee`; secondary `#93a6c4`; muted `#5f7799`; faint `#43597a`.
- **Royal blue accent** `#004a94` → `#0060c4` → `#2a8fe6`; bright `#3b82f6`; link/active `#5b9bff`; sky `#4cc9ff`/`#38bdf8`; tile bg `#12335c`.
- **Lime "live/now/positive"** `#b8ff4c` on `#1f331a` (chip) / `#2a5a2a` (bar).
- Gradients: brand `135deg #004a94→#3b82f6`; hero `120–150deg #004a94→#0060c4→#2a8fe6`; progress `90deg #004a94→#4cc9ff`.

**Typography** — **Space Grotesk** (400–700) for everything; numbers/tabular figures inline. Sizes: hero desktop 44px / mobile 25–29px; screen titles 25px; section headings 15.5–18px; KPI 30px; body 13–14px; labels 11–12.5px; micro 10–11px. Tracking `-.02em`/`-.03em` on big display.

**Radius**: chips/buttons 9–14px; cards 15–18px; hero 22–24px; phone screen 35px; avatars/FABs/dots 999px.
**Spacing**: content padding 24–28px (desktop) / 16–20px (mobile); card padding 14–20px; grid gap 14–20px.
**Glow/shadow**: brand & primary buttons `0 8px 20px -8px rgba(0,74,148,.9)`; brand tile `0 0 20px -4px rgba(59,130,246,.7)`; live dot `0 0 10–12px #b8ff4c`. Cards are otherwise border-only.

## Assets
- **Icons**: [Phosphor Icons](https://phosphoricons.com) — regular, fill, bold. Used: `church`, `house`, `play-circle`/`play`, `users-three`/`users`/`user`/`user-plus`/`user-circle`, `calendar-star`/`calendar-blank`, `hand-heart`, `book-bookmark`/`book-open`, `chats-circle`, `bell`/`bell-ringing`, `gear`, `magnifying-glass`, `squares-four`, `chart-line-up`, `broadcast`, `music-notes`, `basketball`, `hands-praying`, `buildings`, `globe-hemisphere-east`, `repeat`, `pause`/`skip-back`/`skip-forward`/`shuffle`/`bookmark-simple`, `microphone-stage`, `check-circle`, `caret-*`, `arrow-right`, `dots-three`, `plus`, status-bar glyphs. Substitute with the codebase's icon set.
- **Fonts**: Space Grotesk (Google Fonts).
- **No raster images** — sermon/event artwork is gradient placeholders (swap for real thumbnails); avatars are initials or color dots.
- **Charts**: hand-built (CSS bars). Reproduce with the codebase's chart lib keeping the same colors/series.

## Files
- `Church App Afterglow (all screens).dc.html` — the HTML design reference. Implement `#1a`, `#2a`, `#2b`, `#3a`. Earlier exploration of other directions lives in `Church App Bold.dc.html` (out of scope).
