# Cohort Console

A review desk for an intern programme, built on the [Mazer](https://github.com/zuramai/mazer) Bootstrap 5 admin template for the KeshavSoft Task 3 front-end assessment.

Mentors use it to see who is waiting for review, score a submission against a five-point rubric, approve it or send it back with a note, and spot interns who are falling behind. Every number on screen comes from `data.json` through a small REST layer, and the same screens can be pointed at a real backend from Settings.

All names and data are fictional. Nothing here is an official KeshavSoft product.

**Live demo:** https://dubi.swethank.com (mirror: https://cohort-console-liard.vercel.app) · **Repository:** https://github.com/swethankreddy/mazer (branch `cohort-console`)

| Overview | Submissions |
|---|---|
| ![Overview: totals, review queue, interns at risk, submissions per day](docs/screenshots/overview.png) | ![Submissions: filters, status tabs, sortable table](docs/screenshots/submissions.png) |

| Interns | Interns on a phone |
|---|---|
| ![Interns roster with a cell per task](docs/screenshots/interns.png) | <img src="docs/screenshots/interns-phone.png" alt="Interns on a 390 px phone: rows become cards" width="260"> |

## What the brief asked for, and where it is

| Brief | Where |
|---|---|
| Fork Mazer and customise the UI (theme, layout, new components) | Theme in Mazer's own SCSS variables; five new screens; review drawer, profile drawer, toast, status badges, task strip, lateness scale |
| Bind components to `data.json` or API endpoints | `src/assets/static/data/data.json`, served through `api/client.js` and `api/mock.js` (REST routes), switchable to a remote URL. Table columns and stat cards are also bound to a JSON spec, `ui.json`. |
| Bootstrap 5, ES6, responsive | Bootstrap offcanvas, btn-group, pagination, grid and forms with Bootstrap validation states; ES modules with no framework; checked at 1440, 1280, 1024, 768, 390 and 360 px (no page scrolls sideways), light and dark |
| README with changes, setup and logic | This file |

No layout or sample `data.json` came with the brief, so both were designed here: the layout from a plan approved before building, and the data from a seeded generator (`npm run seed`).

## Run it

```bash
npm install --legacy-peer-deps --ignore-scripts   # Mazer's peer ranges and husky hook need these flags
npm run dev          # http://localhost:5173/index.html
npm run build        # static site in dist/
npm run seed         # optional: regenerate data.json (same seed gives the same data)
```

`dist/` is a plain static site. Any static host serves it.

## Screens

| Page | What it does | Data |
|---|---|---|
| `index.html` Overview | The review chart: totals, review queue, interns at risk on a 0–7 day scale, submissions per day. **N** opens the oldest waiting submission. | `GET /overview`, `GET /submissions` |
| `submissions.html` | Every hand-in. Search, task and mentor filters, status tabs with counts, sortable columns, 20 per page, CSV export. Filters live in the URL, so a view can be shared. | `GET /submissions?…` |
| `interns.html` | Roster with a cell per task (approved, in review, changes, overdue, not due), filtered by mentor or college. A row opens the intern's profile with their history and latest feedback. **Add intern** opens a validated form. | `GET /interns`, `GET /interns/:id`, `POST /interns` |
| `tasks.html` | The six tasks with hand-ins, waiting, overdue, pass rate and average. A row opens its submissions. | `GET /tasks` |
| `settings.html` | Data source (sample or remote URL), simulated delay and failures, discard local changes, the API contract. | `localStorage` |

The sidebar lists only these five screens. Mazer's demo pages (components, forms, charts, maps and so on) are still in `src/` and still build, so the starting point stays visible in the repository, but they are not in the product menu. Mazer's original dashboard is at `template-dashboard.html`.

### Top bar and sidebar footer

Started from Mazer's navbar pattern (`layouts/vertical-navbar.html`) and laid out for this product: `partials/topbar.html`, the footer in `layouts/sidebar.html`, behaviour in `components/topbar.js`.

- **Search or run a command** (`⌘K`, `Ctrl K` or `/`): one field instead of a separate search box and Commands button. It opens a palette with grouped interns, submissions and tasks from `GET /search`, plus actions: go to any screen, review next, add intern, export CSV, switch theme, keyboard shortcuts.
- **Batch progress**: "Week 6 of 10" with a bar, from `GET /meta`; opens Tasks.
- **Notifications**: unread badge, All / Unread, mark all as read (remembered in this browser); each item opens the submission or intern.
- **Sidebar footer** (the lower-left corner): the data source (Sample data with latency, a live API host, or a warning when failures or slow requests are simulated), a light/dark switch, and the signed-in mentor. Rohan Kulkarni is the mentor every review in this demo is recorded as; his menu shows his interns, queue and review count from `GET /me`. Sign-in is not part of the demo, and Sign out says so.
- Phones: the field becomes a search icon and the footer travels with the slide-in sidebar.

### Reviewing

1. Open a row, or press **N**, or select **Review next**.
2. Score five criteria, each No / Partly / Yes (0, 1, 2), for a mark out of 10.
3. **Approve** stays disabled until all five are scored. **Request changes** needs a note so the intern knows what to fix.
4. A toast confirms the decision with **Undo**. The sidebar count and every list update.

Keyboard: arrow keys move through rows, Enter opens one, Escape closes the drawer and returns focus to the row.

### Adding an intern

1. **Add intern** on the Interns page opens a form in a Bootstrap offcanvas: name, college (suggestions from the existing colleges), branch, year, pass-out year and mentor.
2. The browser's own constraint validation runs first (`required`, `minlength`, `pattern`, `min`/`max`), each field shows its message under it with Bootstrap's `is-invalid` and `invalid-feedback`, and focus moves to the first problem. A field is checked when you leave it, then live while you fix it.
3. The form sends `POST /interns`. The mock runs the same checks again, since a server should not trust the client, and also rejects a name already in the batch (409). Errors the API returns per field are shown on that field.
4. On success the drawer closes, a toast confirms, and the roster filters to the new row and highlights it. The new intern also appears in the Overview totals and the Tasks counts, because every route reads the same merged data.

## How the data flows

```
page module (pages/*.js)
   └─ api.get('/submissions?status=rev')          api/client.js
         ├─ source = mock   → wait(latency) → maybe fail → mock.js handle()
         │                       reads data.json once, adds local interns ("cc:interns") and reviews ("cc:patches"),
         │                       derives waiting time, lateness, counts, pass rates
         └─ source = remote → fetch(baseURL + path), JSON, readable errors
```

Pages never know which source they are using.

The layout is data too. `assets/static/data/ui.json` lists the stat cards and every table's columns (label, cell type, field path, sort key, where it goes on a phone). `core/spec.js` renders them. Adding, removing or reordering a column is a JSON edit. This follows the same idea as KeshavSoft's own `json-to-dom` packages: describe the UI in JSON, render it in one place. Every list has a loading skeleton, an empty state and an error state with **Try again**. To see them, set a delay or a failure rate in Settings.

**Loading.** Skeletons are part of the HTML (`partials/skeletons.html`, rendered at build time from the same `ui.json`), so a fresh page paints its real headings, stat labels, icons and column headers at once, with grey shapes only where data will go. Each shape matches its content: bars sit inside the real text line boxes, rows keep their 60 px height and the chart keeps its 180 px box, so nothing moves when data arrives (measured: no layout shift on any screen). The shimmer starts only after 300 ms, so a fast load never flashes. The first fill fades in once in 200 ms; filter and sort reloads stay instant. If a request fails, its placeholders are cleared and the error is shown in their place.

Times are computed against `cohort.asOf` in the data (11 Dec 2026, 09:40 IST), so the sample reads the same whenever it is opened.

### API contract

All endpoints return JSON. A backend serving these replaces the mock with no front-end change.

| Method | Path | Returns |
|---|---|---|
| GET | `/overview` | cohort, totals (waiting, approvedThisWeek, avgScore, overdue), counts, oldestWaiting, atRisk, daily |
| GET | `/submissions?q&status&task&mentor&sort&dir&page&per` | `{ items, total, page, pages, per, counts }` |
| GET | `/submissions/:id` | one submission plus the rubric `criteria` |
| PATCH | `/submissions/:id` | body `{ status, scores, feedback }`, returns the updated submission |
| POST | `/interns` | body `{ name, college, branch, year, passOut, mentorId }`, returns the new intern with its `id`; 400 or 409 with `{ message, fields }` naming each invalid field |
| GET | `/interns?q&mentor&college&sort&dir` | `{ items, total }` with per-task progress |
| GET | `/interns/:id` | intern plus their submissions |
| GET | `/tasks` | tasks with counts, passRate, avgScore |
| GET | `/meta` | cohort, mentors, tasks, criteria, colleges, status counts |
| GET | `/search?q` | `{ interns, submissions, tasks }`, up to 5 each; names ranked before colleges |
| GET | `/notifications` | `{ items: [{ id, kind, title, body, at, href }] }`: hand-ins in the last 3 days, tasks overdue in the last week, reviews by other mentors |
| GET | `/me` | the signed-in mentor: name, role, email, interns, waiting, reviewed |

### data.json

`scripts/seed.mjs` writes it from a fixed seed: 48 interns, 3 mentors, 6 tasks, 5 rubric criteria and 200 submissions with statuses `rev` (in review), `apv` (approved), `chg` (changes requested) and `due` (overdue, nothing submitted). Interns carry the fields from a real internship registration form (college, pass-out year, branch, year); college names are fictional. Repository and live-site links point at `example.org`.

Each top-level array (`interns`, `mentors`, `tasks`, `submissions`) is treated as a table. The mock reads them through a small `table()` helper with the same verbs as KeshavSoft's file-based JSON store, `@keshavsoft/kschema` (`get`, `findByPk`, `filterByColumns`), so the same data could move behind a kschema or json-api-builder backend.

## What changed in Mazer

| File | Change |
|---|---|
| `src/assets/scss/_variables.scss` | Palette "Graphite & Brass" (stone canvas `#FAF7F4`, text `#1E1A14`, graphite primary `#24211D`, status colours), Geist, 10px radius, white sidebar |
| `src/assets/scss/themes/dark/_variables-dark.scss` | Matching dark values |
| `src/assets/scss/themes/dark/app-dark.scss` | Imports the product rules again inside `html[data-bs-theme="dark"]`, because Mazer re-emits Bootstrap there with higher specificity |
| `src/assets/scss/_fonts.scss` | Nunito replaced by self-hosted Geist (variable woff2) |
| `src/assets/scss/components/_sidebar.scss` | Quieter sidebar: smaller titles, softer active item, faster transitions |
| `src/assets/scss/cohort/_tokens.scss`, `_cohort.scss` | New: generated colour tokens for light and dark, and all product components (page heads, stat cards, cards, segmented filters, pills, avatars, drawers) |
| `src/assets/scss/app.scss` | Imports the two files above |
| `src/layouts/sidebar.html` | Text brand instead of the logo image; count badge for items with a `count` key; label on the theme switch |
| `src/sidebar-items.json` | Only the five product screens; Mazer's demo entries removed from the menu (the pages remain) |
| `src/partials/footer.html` | Credits Mazer (MIT) and states the data is fictional |
| `src/partials/cohort-overlays.html` | New: review drawer, profile drawer, toast stack |
| `src/index.html` | Now the Overview; Mazer's dashboard moved to `template-dashboard.html` |
| `src/submissions.html`, `interns.html`, `tasks.html`, `settings.html` | New pages, each extending Mazer's `master.html` |
| `src/assets/js/cohort/` | New: `api/` (client, mock, settings), `core/` (DOM helpers with HTML escaping, formatting, URL state, boot), `components/`, `pages/` |
| `src/assets/static/data/data.json` | New sample data |
| `src/assets/static/data/ui.json` | New: JSON spec for stat cards and table columns |
| `scripts/seed.mjs` | New data generator |

Mazer's own JavaScript, build and demo pages are unchanged. To see the full diff against the template: `git diff upstream/main --stat`.

## Decisions

- **Graphite & Brass.** A warm stone canvas, white cards, near-black graphite for actions and a brass tone only where the eye should go (links, selection, the chart). No purple anywhere. With the brand this quiet, the status pills carry most of the colour on screen, so state is what stands out. Titles sit on the page rather than in a coloured band.
- **Colour built, not picked.** The palette was generated in OKLCH so lightness steps look even across hues, and greys are tinted toward the accent. Every text and background pair passes WCAG AA in both themes (lowest 4.66:1 light, 6.3:1 dark), and the four status colours pass a colour-blind separation check (deuteranopia ΔE 10.9 light, 12.1 dark). Three directions were compared before this one was chosen.
- **Status is never colour alone.** Every pill carries an icon and a word. Initials avatars use six identity tints that are separate from the status colours.
- **Hard to make a mistake.** Approve is disabled until the rubric is complete. Request changes asks for a note. Every decision can be undone from the toast.
- **Plain ES modules, no framework.** The brief is about Bootstrap 5 and ES6, so the product code is small modules over Mazer's existing Bootstrap bundle. `html\`\`` escapes every value, so names and feedback can't inject markup.
- **Motion is short and only where something changes.** The drawer slides in 280 ms, toasts fade in 200 ms and buttons press to 98%. Hover effects only apply to mouse pointers, and reduced-motion is respected.
- **Accessibility.** Real buttons for sorting with `aria-sort`, radio groups for the rubric, one tab stop per table with arrow keys, focus returned after the drawer closes, 44 px touch targets on phones, and WCAG AA contrast for text.

### Trade-offs

- Reviews and interns added with sample data are stored in the browser (`localStorage`), not on a server, and `data.json` itself is never modified. Settings can discard them.
- The build keeps Mazer's old browser target, so page start-up avoids top-level `await`.
- `package-lock.json` is ignored by Mazer (it ships `yarn.lock`), so installs resolve fresh. The install flags above are needed for Mazer's own dependencies.

## Credits

- [Mazer](https://github.com/zuramai/mazer) by zuramai, MIT licence.
- [Geist](https://github.com/vercel/geist-font), SIL Open Font Licence 1.1.
- Bootstrap 5, Bootstrap Icons and ApexCharts, as bundled with Mazer.
