# Library Management System

A modern, role-aware **Library Management System** built as a complete front-end application with **HTML5, CSS3, Vanilla JavaScript, Bootstrap 5 and localStorage** — no backend, no framework, no build step.

Athenaeum combines a premium institutional dashboard with working library operations: catalogue search, inventory control with stock validation, a checkout desk with automatic due dates, overdue tracking, returns, loan history and a read-only student portal.

![Dashboard — desktop](assets/images/dashboard-desktop.png)

---

## Table of contents

1. [Live demo & screenshots](#live-demo--screenshots)
2. [Quick start](#quick-start)
3. [Demo accounts & sign-in](#demo-accounts--sign-in)
4. [Features](#features)
5. [Technology stack](#technology-stack)
6. [Project structure](#project-structure)
7. [Architecture & modules](#architecture--modules)
8. [Data model](#data-model)
9. [Business rules enforced](#business-rules-enforced)
10. [Sample data](#sample-data)
11. [Persistence, backup & reset](#persistence-backup--reset)
12. [CSV exports](#csv-exports)
13. [Deployment](#deployment)
14. [Testing](#testing)
15. [Limitations](#limitations)

---

## Live demo & screenshots

| Desktop catalogue | Mobile dashboard |
| --- | --- |
| ![Catalogue — desktop](assets/images/catalogue-desktop.png) | ![Dashboard — mobile](assets/images/dashboard-mobile.png) |

Captured at 1440 × 1000 (desktop) and 390 × 844 (mobile) with the bundled sample data on first launch.

No deployment is required to use the project — see [Quick start](#quick-start). Deployment instructions for GitHub Pages and Vercel are included below.

---

## Quick start

The application is fully static. Because it uses `localStorage`, run it from a local HTTP server rather than opening the file directly.

```bash
# from the project root
python3 -m http.server 8000
# then open http://localhost:8000
```

Alternatives:

```bash
npx serve .            # Node.js
npx http-server . -p 8000
```

Or use the **Live Server** extension in VS Code / any static file server.

> There is no `npm install`, no bundler and no compilation. Opening `index.html` in a browser also works in most modern browsers, but `localStorage` is scoped per file URL in some browsers, so an HTTP server is recommended.

The first visit seeds the full demo dataset (20 books, 8 students, 20 loans). Sign in with one of the [demo accounts](#demo-accounts--sign-in). Refreshing the page keeps your changes; the seed runs only when the storage keys are absent.

---

## Demo accounts & sign-in

The site opens on `index.html`, the sign-in screen, where a session requires a username, password and the matching role.

| Role | Username | Password | Access |
| --- | --- | --- | --- |
| **Librarian** | `ava.mitchell` (or the configured librarian email) | `athenaeum123` | Full catalogue, inventory management, checkout, returns, all loans, history, settings |
| **Student** | `aarav.sharma` (or `STU-1001`, any seeded student ID or email) | `student123` | Catalogue browsing and only that student's current loans/history |

The sign-in page lists both sample accounts and offers one-click fill buttons. Selecting the wrong role for an account is rejected, and the role decides which pages and mutations are available after sign-in.

**Create an account** (`signup.html`, linked from the sign-in card) registers a librarian or student with a full name, a unique username and a password. Accounts are saved in `library_accounts` in this browser, so they survive refreshes and demo-data resets; a new student also gets an empty student record (with its own student ID) so My Books stays personal. Passwords are stored as plain text in localStorage — demo only.

The student card follows **Settings → Default demo student**; any seeded student can also sign in with their own ID or email. The demo student signs in with the username `aarav.sharma`, and the `STU-1001` student ID keeps working. Sign out from the profile menu to return to the sign-in screen. Protected pages redirect there when there is no valid session, and the stored session is revalidated against its account role on every page load.

> **Important:** this is an educational frontend MVP. Accounts are fictional and the demo passwords are constants in `js/auth.js`, checked in JavaScript. There is no server, token or hashed credential store. Role restrictions are enforced inside JavaScript data functions so hiding buttons is never the only protection, but a client-side check is **not a production security boundary**.

---

## Features

### Shared
- Responsive application shell: dark navy sidebar, sticky top bar, mobile drawer, backdrop and keyboard support (`⌘K` / `Ctrl+K` for search, `Esc` closes the drawer).
- Global search that opens the catalogue with the query applied.
- Notification bell with live overdue and due-soon alerts.
- Summary cards and dashboards calculated from real records after every mutation.
- Toasts for success, warning and error outcomes; modal confirmations for consequential actions.
- Empty states, loading skeleton, animated transitions, accessible status labels (icon + text, never colour alone).
- Category, availability and loan-status filters; sorting; CSV export; CSV-escaped values; BOM for Excel.
- Currency-free, dependency-light UI with the required palette: Midnight Navy, Deep Indigo, Electric Teal, Soft Lavender, Warm Off-White, Pure White and Coral.

### Librarian
- **Dashboard** — total titles, total copies, available copies, active loans and overdue loans; due-this-week and overdue highlights; quick actions; recent checkout/return activity; collection-health donut; recently added and unavailable titles; overdue alerts with inline return; category distribution.
- **Book catalogue** — search by title, author or ISBN; category and availability filters; sorting (title, author, availability, recently added); grid and table views; details modal; direct checkout link; CSV export.
- **Inventory management** — add and edit books; validate required fields, ISBN format and duplicates, whole-number copy counts, available ≤ total, total ≥ copies on loan; archive and restore; block archiving while copies are on loan; search/filter/sort including archived records.
- **Checkout** — pick a student, pick an available book, live availability and limit checks, automatic checkout date, automatic due date from the configured loan period, confirmation modal, success toast naming book/student/due date, exactly one copy decremented.
- **Active loans** — all open loans with student ID, book, dates and live status; filters for on track / due soon / overdue; search and sorting; CSV; confirmed return that restores one copy and prevents duplicate returns.
- **Loan history** — completed loans with checkout, due, return dates and final status (returned / returned late); filters, search, sorting and CSV.
- **Settings** — library name, loan period, borrowing limit, librarian identity, demo student, local storage usage, JSON backup export and a guarded demo-data reset.

### Student
- Personal dashboard with active/overdue counts, borrowing limit usage and reading history.
- Catalogue browsing with search, category and availability filters (read-only).
- **My Borrowed Books** — profile, current loans with progress and due labels, overdue alerts, searchable history with timeliness, CSV export.
- Protected routes: inventory, checkout, active loans, loan history and settings render a clear "Librarian access required" panel instead of the page, and every mutation function rejects student calls with a `PermissionError`.

---

## Technology stack

| Layer | Choice |
| --- | --- |
| Structure | HTML5 semantic markup |
| Styling | CSS3 custom properties, grid/flex layouts, keyframe animation, responsive media queries |
| UI framework | Bootstrap 5.3 (grid, forms, dropdowns, modals, utilities) + Bootstrap Icons 1.11 |
| Logic | Vanilla JavaScript (ES5/ES6 syntax, IIFEs, no framework, no bundler) |
| Persistence | `localStorage` (`library_books`, `library_students`, `library_loans`, `library_settings`, `library_session`, `library_accounts`) |
| Typography | Plus Jakarta Sans via Google Fonts (system-font fallback) |

No React, Vue, Angular, Chart.js, database or server is used. Charts are drawn with CSS (`conic-gradient`, meters) to stay within the required stack.

---

## Project structure

```
Library-management/
├── index.html                  # Sign-in page (first page): username, password + role
├── signup.html                 # Create a librarian or student account
├── pages/
│   ├── dashboard.html
│   ├── catalogue.html
│   ├── inventory.html
│   ├── checkout.html
│   ├── active-loans.html
│   ├── loan-history.html
│   ├── my-books.html
│   └── settings.html
├── css/
│   ├── style.css               # tokens, shell, sidebar, topbar, utilities
│   ├── components.css          # buttons, cards, tables, badges, modals, toasts
│   ├── dashboard.css           # dashboard, charts, student portal widgets
│   ├── responsive.css          # tablet / mobile refinements
│   ├── landing.css             # backdrop, brand and footer shared by the sign-in page
│   └── login.css               # sign-in form and demo account cards
├── js/
│   ├── util.js                 # dates, formatting, escaping, covers, CSV download
│   ├── storage.js              # localStorage layer, safe seeding, settings, usage
│   ├── sample-data.js          # 20 books, 8 students, 20 loans (relative dates)
│   ├── validation.js           # ISBN & copy-count validation, error types
│   ├── permissions.js          # roles, action guard, page access
│   ├── auth.js                 # demo credential check, session guard, sign-out
│   ├── books.js                # inventory domain logic
│   ├── students.js             # student directory & stats
│   ├── loans.js                # checkout, returns, overdue maths, activity
│   ├── filters.js              # generic search / sort helpers
│   ├── ui.js                   # badges, covers, empty states, CSV, busy states
│   ├── notifications.js        # toast stack + promise-based confirm modal
│   ├── navigation.js           # shell rendering, nav, alerts, account menu
│   ├── dashboard.js
│   ├── catalogue.js
│   ├── inventory.js
│   ├── checkout.js
│   ├── active-loans.js
│   ├── loan-history.js
│   ├── my-books.js
│   ├── settings.js
│   ├── signup.js               # registration form controller
│   ├── login.js                # sign-in form controller
│   └── app.js                  # bootstrap, storage init, auth + page guard, dispatcher
├── assets/
│   └── images/                 # README screenshots
├── README.md
└── TESTING.md
```

Each page loads the core modules in a fixed order (`util → storage → sample-data → validation → permissions → auth → notifications → books → students → loans → filters → ui → navigation → page module → app`). Page modules register themselves as `LMS.pages[page]`, and `app.js` initialises only the current page.

---

## Architecture & modules

**Single global namespace.** Every script attaches to `window.LMS` through an IIFE. No build step, no module loader, and the project works from any static host.

**Layered responsibilities**

```
pages/*.html        markup, containers, forms, modals
   ↓
page modules        DOM rendering, filters, event wiring
   ↓
domain modules      Books / Loans / Students — validation + permission guards
   ↓
storage.js          safe JSON read/write, seeding, settings, session
   ↓
localStorage
```

**Role enforcement.** `permissions.js` exposes `can()` / `require(action)` and page access rules. It is called by the page dispatcher (blocking restricted routes), inside every mutating domain function (`Books.create/update/archive/restore`, `Loans.checkout/returnBook`) and by the storage boundary for settings, backup export and demo reset (`Store.saveSettings/exportData/resetDemoData`). Hiding buttons is not the only barrier. Low-level `setBooks` / `setLoans` writes remain unguarded by design: they are the trusted persistence primitives used by the guarded domain layer and by startup reconciliation.

**Demo sign-in.** `auth.js` matches a username and password to a librarian or student account, rejects a role that does not match the account, and stores `authenticated`, `username`, `role` and `studentId` in `library_session`. On every app-page load it revalidates that username/role pairing and `app.js` redirects unauthenticated visitors to the sign-in page (`index.html`), preserving the requested page as a safe `next` parameter. Signing out clears the session. `signup.html` adds new accounts (name, unique username, password and role) to `library_accounts`, and created students get a matching student record so their portal stays personal. Credentials live in the client bundle and still are not a production security boundary.

**Safe initialisation.** `Store.init()` seeds only when `library_books` is missing. A missing students/loans/settings key is filled with an empty array/defaults; existing records are never overwritten. `Books.reconcile()` then repairs any impossible availability values (negative, fractional, or greater than total minus active loans).

**Live overdue status.** Loan records store `status: "active" | "returned"` and dates. Overdue/due-soon state is never stored; it is derived on read by comparing the due date with the current date. Returned loans are excluded from active and overdue counts automatically.

**Cancellation-safe confirmations.** `LMS.Confirm.ask()` builds a Bootstrap modal and returns a promise resolving `true` only on explicit confirmation. It is used for checkout, return, archive and reset, and supports a summary table of the affected records.

---

## Data model

### `library_books`
```json
{
  "id": "BK-001",
  "title": "The Midnight Library",
  "author": "Matt Haig",
  "isbn": "9781786892737",
  "category": "Fiction",
  "totalCopies": 6,
  "availableCopies": 5,
  "archived": false,
  "addedAt": "2026-10-15"
}
```

### `library_students`
```json
{
  "id": "STU-1001",
  "studentId": "STU-1001",
  "name": "Aarav Sharma",
  "email": "aarav.sharma@athenaeum.edu",
  "course": "Computer Science",
  "year": 3,
  "joinedAt": "2023-09-04"
}
```

### `library_loans`
```json
{
  "id": "LN-2001",
  "bookId": "BK-001",
  "studentId": "STU-1001",
  "checkoutDate": "2026-11-06",
  "dueDate": "2026-11-27",
  "returnDate": null,
  "status": "active",
  "issuedBy": "Ava Mitchell"
}
```

### `library_settings`
```json
{
  "libraryName": "Athenaeum Library",
  "loanPeriodDays": 21,
  "maxLoansPerStudent": 4,
  "demoStudentId": "STU-1001",
  "librarianName": "Ava Mitchell",
  "librarianEmail": "ava.mitchell@athenaeum.edu",
  "dueSoonDays": 3,
  "schemaVersion": 1
}
```

`library_session` stores the authenticated account (`authenticated`, `username`, `role`, `studentId`, `signedInAt`). It is deliberately separate from the four required data keys. `library_accounts` holds accounts created on the sign-up page and is left untouched by a demo-data reset.

---

## Business rules enforced

| Rule | Where |
| --- | --- |
| Checkout removes exactly one available copy | `loans.js` |
| Return adds exactly one copy, capped at total copies | `loans.js` |
| Duplicate returns rejected | `loans.js` (status/returnDate check) |
| Zero-availability books cannot be checked out | `checkout.js` UI + `loans.js` guard |
| Borrowing limit blocks further checkouts | `loans.js` guard |
| Terminal can never go negative | validate + `Math.max(0, …)` + `Books.reconcile()` |
| Available copies cannot exceed total − copies on loan | `validation.js`, `books.js`, inventory form |
| Total copies cannot drop below active loans | `validation.js`, `books.js` |
| ISBN-10/ISBN-13 format and uniqueness | `validation.js` |
| Archiving blocked while copies are on loan | `books.js` + inventory messaging |
| Returned loans never count as active or overdue | `loans.js` |
| Students cannot mutate inventory or loans | `permissions.js` + domain guards |
| Loan period changes affect new checkouts only | snapshot of due date at checkout |

---

## Sample data

Seeded on first launch, relative to that day so every status is demonstrable:

- **20 books** across 16 categories: fully available, low stock, fully unavailable, and one archived title.
- **8 students** with courses, years and email addresses.
- **20 loans**: 15 active (4 overdue, 3 due soon, 8 on track) and 5 returned (3 on time, 2 late).
- Due dates are stored at seed time, so overdue loans remain genuinely overdue as the clock advances.
- Availability is derived from active loans during seeding, so the initial inventory is consistent.

Aarav Sharma (the demo student) has 2 active loans — one due soon and one due tomorrow — plus a returned book after the walkthrough.

To restore the original data at any time: **Settings → Local data → Reset demo data** (confirmation required), or clear the site's localStorage.

---

## Persistence, backup & reset

- All edits are written through `storage.js`. Reloading the page preserves books, loans, settings and the signed-in account until you sign out.
- **Backup:** Settings → Local data → *Export JSON backup* downloads books, students, loans, settings and a timestamp.
- **Usage:** Settings shows approximate per-key storage usage and record counts.
- **Reset:** guarded confirmation, restores the curated dataset and reloads the app.
- If localStorage is blocked (private mode or policy), a toast warns that changes cannot survive a refresh.

---

## CSV exports

Available on the catalogue, inventory, active loans, loan history and personal history. Files are generated client-side, UTF-8 with BOM, quoted and escaped. Exports respect the current search/filter/sort selection.

---

## Deployment

### GitHub Pages

```bash
git init
git add .
git commit -m "Athenaeum Library OS"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / root → Save**.

The sign-in page is served at `https://<you>.github.io/<repo>/`; all asset paths are relative, so pages and scripts resolve under the repository sub-path.

### Vercel

**Dashboard:** New Project → import the repository → Framework Preset **Other** → Build Command empty → Output Directory `.` → Deploy.

**CLI:**
```bash
npx vercel --prod
```
Accept the defaults (no build step, output `.`). `index.html` is served as the root document.

Both hosts serve static files only; there is no server component. Fonts, Bootstrap and Bootstrap Icons are loaded from CDNs, so an internet connection is required on first load.

---

## Testing

A full checklist with results — including the 18 mandatory scenarios, inventory invariants, duplicate returns, role enforcement, persistence and mobile width — is in **[TESTING.md](TESTING.md)**.

Quick manual pass:

1. Open the site — the sign-in page loads first — choose **Librarian**, and use `ava.mitchell` / `athenaeum123`.
2. Catalogue → search `dune`; clear filters; switch to table view.
3. Inventory → add a book; try a duplicate ISBN (rejected); edit it.
4. Checkout → select a student and book → confirm; note the due date.
5. Active Loans → return that loan; try returning it again (blocked).
6. Sign out from the profile menu, sign in as `aarav.sharma` / `student123` (Student); open Inventory directly → access-denied panel.
7. Refresh after adding a book → data persists.
8. Resize to 390 px or open on a phone → hamburger drawer, stacked forms, scrollable tables.
9. **Create an account** from the sign-in card, sign out, then sign back in with the username and password you chose.

---

## Limitations

- **Not production authentication.** Demo passwords are constants in `js/auth.js` and are checked in the browser; anyone with access to the code can read them. Do not protect real records with this pattern.
- **Data is local to one browser profile/device.** There is no sync, sharing or multi-user concurrency; clearing site data removes everything.
- **No student self-service.** Students cannot check out or return books; the portal is read-only, as specified.
- **No hard deletes.** Archiving preserves loan history; there is no delete or restore-from-archive UI beyond the restore action.
- **Single branch, no external integrations.** Payments, barcode/RFID, email/SMS reminders, multi-branch management and real analytics exports are out of scope.
- **CDN dependency.** Bootstrap, Bootstrap Icons and the web font require network access; the app is otherwise offline-capable after caching.
- **Date handling uses the browser's local timezone and date-only values.** Due dates are inclusive whole-day comparisons.
- **No separate Analytics page.** Dashboard analytics (collection health, overdue alerts, category distribution) are implemented as optional dashboard sections.
- **The optional React + Vite + Chart.js path from the PRD was intentionally not used**, to keep the core implementation complete and dependency-free.

---

Built as a frontend engineering demonstration — HTML5, CSS3, Vanilla JavaScript, Bootstrap 5 and localStorage.
