# Cohort Console

A review desk for an intern programme, built on the [Mazer](https://github.com/zuramai/mazer) Bootstrap 5 admin template for the KeshavSoft Task 3 front-end assessment.

Mentors use it to see who is waiting for review, score a submission against a five-point rubric, approve it or send it back with a note, and spot interns who are falling behind. Every number on screen comes from `data.json` through a small REST layer, and the same screens can be pointed at a real backend from Settings.

All names and data are fictional. Nothing here is an official KeshavSoft product.

**Live demo:** _to be added_

## What the brief asked for, and where it is

| Brief | Where |
|---|---|
| Fork Mazer and customise the UI (theme, layout, new components) | Theme in Mazer's own SCSS variables; five new screens; review drawer, profile drawer, toast, status badges, task strip, lateness scale |
| Bind components to `data.json` or API endpoints | `src/assets/static/data/data.json`, served through `api/client.js` and `api/mock.js` (REST routes), switchable to a remote URL |
| Bootstrap 5, ES6, responsive | Bootstrap offcanvas, btn-group, pagination and forms; ES modules with no framework; tested at 1440, 1280, 1024 and 390 px, light and dark |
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
| `interns.html` | Roster with a cell per task (approved, in review, changes, overdue, not due). A row opens the intern's profile with their history and latest feedback. | `GET /interns`, `GET /interns/:id` |
| `tasks.html` | The six tasks with hand-ins, waiting, overdue, pass rate and average. A row opens its submissions. | `GET /tasks` |
| `settings.html` | Data source (sample or remote URL), simulated delay and failures, discard local reviews, the API contract. | `localStorage` |
| `template-dashboard.html` | Mazer's original dashboard, kept for reference. The rest of Mazer's demo pages are under "Template reference" in the sidebar. | — |

### Reviewing

1. Open a row, or press **N**, or select **Review next**.
2. Score five criteria, each No / Partly / Yes (0, 1, 2), for a mark out of 10.
3. **Approve** stays disabled until all five are scored. **Request changes** needs a note so the intern knows what to fix.
4. A toast confirms the decision with **Undo**. The sidebar count and every list update.

Keyboard: arrow keys move through rows, Enter opens one, Escape closes the drawer and returns focus to the row.

## How the data flows

```
page module (pages/*.js)
   └─ api.get('/submissions?status=rev')          api/client.js
         ├─ source = mock   → wait(latency) → maybe fail → mock.js handle()
         │                       reads data.json once, applies local reviews (localStorage "cc:patches"),
         │                       derives waiting time, lateness, counts, pass rates
         └─ source = remote → fetch(baseURL + path), JSON, readable errors
```

Pages never know which source they are using. Every list has a loading skeleton, an empty state and an error state with **Try again**. To see them, set a delay or a failure rate in Settings.

Times are computed against `cohort.asOf` in the data (11 Dec 2026, 09:40 IST), so the sample reads the same whenever it is opened.

### API contract

All endpoints return JSON. A backend serving these replaces the mock with no front-end change.

| Method | Path | Returns |
|---|---|---|
| GET | `/overview` | cohort, totals (waiting, approvedThisWeek, avgScore, overdue), counts, oldestWaiting, atRisk, daily |
| GET | `/submissions?q&status&task&mentor&sort&dir&page&per` | `{ items, total, page, pages, per, counts }` |
| GET | `/submissions/:id` | one submission plus the rubric `criteria` |
| PATCH | `/submissions/:id` | body `{ status, scores, feedback }`, returns the updated submission |
| GET | `/interns?q&mentor&sort&dir` | `{ items, total }` with per-task progress |
| GET | `/interns/:id` | intern plus their submissions |
| GET | `/tasks` | tasks with counts, passRate, avgScore |
| GET | `/meta` | cohort, mentors, tasks, criteria, status counts |

### data.json

`scripts/seed.mjs` writes it from a fixed seed: 48 interns, 3 mentors, 6 tasks, 5 rubric criteria and about 200 submissions with statuses `rev` (in review), `apv` (approved), `chg` (changes requested) and `due` (overdue, nothing submitted). Repository and live-site links point at `example.org`.

## What changed in Mazer

| File | Change |
|---|---|
| `src/assets/scss/_variables.scss` | Palette (paper `#FBFBF8`, ink `#1B1E24`, coach blue `#24478F`, status colours), Public Sans, sidebar colours |
| `src/assets/scss/themes/dark/_variables-dark.scss` | Matching dark values |
| `src/assets/scss/themes/dark/app-dark.scss` | Imports the product rules again inside `html[data-bs-theme="dark"]`, because Mazer re-emits Bootstrap there with higher specificity |
| `src/assets/scss/_fonts.scss` | Nunito replaced by self-hosted Public Sans (variable woff2) |
| `src/assets/scss/components/_sidebar.scss` | Quieter sidebar: smaller titles, outlined active item instead of a filled blue one, faster transitions |
| `src/assets/scss/cohort/_tokens.scss`, `_cohort.scss` | New: CSS custom properties for light and dark, and all product components |
| `src/assets/scss/app.scss` | Imports the two files above |
| `src/layouts/sidebar.html` | Text brand instead of the logo image; count badge for items with a `count` key; label on the theme switch |
| `src/sidebar-items.json` | Product menu first; Mazer's demo menu kept under "Template reference" |
| `src/partials/footer.html` | Credits Mazer (MIT) and states the data is fictional |
| `src/partials/cohort-overlays.html` | New: review drawer, profile drawer, toast stack |
| `src/index.html` | Now the Overview; Mazer's dashboard moved to `template-dashboard.html` |
| `src/submissions.html`, `interns.html`, `tasks.html`, `settings.html` | New pages, each extending Mazer's `master.html` |
| `src/assets/js/cohort/` | New: `api/` (client, mock, settings), `core/` (DOM helpers with HTML escaping, formatting, URL state, boot), `components/`, `pages/` |
| `src/assets/static/data/data.json` | New sample data |
| `scripts/seed.mjs` | New data generator |

Mazer's own JavaScript, build and demo pages are unchanged.

## Decisions

- **One look, borrowed from a printed reservation chart.** A coach-blue header band, ruled rows with green-bar banding on every second group of three, and short status codes. It suits a screen whose job is to read down a list and act on one row.
- **Status is never colour alone.** Every badge carries an icon, a code (APV, REV, CHG, DUE) and a word. The palette was checked for colour-blind separation in both themes.
- **Hard to make a mistake.** Approve is disabled until the rubric is complete. Request changes asks for a note. Every decision can be undone from the toast.
- **Plain ES modules, no framework.** The brief is about Bootstrap 5 and ES6, so the product code is small modules over Mazer's existing Bootstrap bundle. `html\`\`` escapes every value, so names and feedback can't inject markup.
- **Motion is short and only where something changes.** The drawer slides in 280 ms, toasts fade in 200 ms and buttons press to 98%. Hover effects only apply to mouse pointers, and reduced-motion is respected.
- **Accessibility.** Real buttons for sorting with `aria-sort`, radio groups for the rubric, one tab stop per table with arrow keys, focus returned after the drawer closes, 44 px touch targets on phones, and WCAG AA contrast for text.

### Trade-offs

- Reviews made with sample data are stored in the browser (`localStorage`), not on a server. Settings can discard them.
- The build keeps Mazer's old browser target, so page start-up avoids top-level `await`.
- `package-lock.json` is ignored by Mazer (it ships `yarn.lock`), so installs resolve fresh. The install flags above are needed for Mazer's own dependencies.

## Credits

- [Mazer](https://github.com/zuramai/mazer) by zuramai, MIT licence.
- [Public Sans](https://public-sans.digital.gov), SIL Open Font Licence 1.1.
- Bootstrap 5, Bootstrap Icons and ApexCharts, as bundled with Mazer.
