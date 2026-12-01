# Testing & QA — Athenaeum Library OS

Manual functional and responsive testing of the complete application.

- **Test date:** 24 November 2026; review passes 26 and 30 November 2026 (sign-in and sign-up added)
- **Data:** freshly seeded demo dataset (20 books, 8 students, 20 loans; 15 active / 4 overdue / 5 returned)
- **Desktop viewport:** 1440 × 1000 (Chromium)
- **Mobile viewport:** 390 × 844 (Chromium, mobile media queries active)
- **Result:** all 18 mandatory scenarios and the sign-in checks pass. No JavaScript console errors were observed on the pages exercised.

> Reproduce these checks after a **Settings → Local data → Reset demo data** so the seeded loans and dates match the expectations below. The sample dataset is generated relative to the day of first launch, so overdue counts stay demonstrable.

---

## How to run the QA pass

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Open DevTools → Console while walking through the scenarios. Sign in as the librarian or student from the sign-in page (`index.html`, the first page); sign out from the profile menu to switch accounts.

---

## Mandatory scenarios

| # | Scenario | Steps | Expected | Actual result | Status |
|---|---|---|---|---|---|
| 1 | Open as librarian | Sign-in page → **Librarian** → `ava.mitchell` / `athenaeum123` | Sign-in accepted; dashboard loads with librarian navigation, Ava Mitchell profile and live counts | 19 active titles, 78 copies, 63 available, 15 active loans, 4 overdue; full librarian sidebar | **Pass** |
| 2 | Search for a book | Catalogue → search `dune` | One matching title, count updates | "Showing 1 of 19 titles", Dune card only; `zzzz` shows "No books match these filters" with a clear-filters action | **Pass** |
| 3 | Add a new book | Inventory → Add new book → title *Library Science Handbook*, author *Elena Rossi*, ISBN `9780306406157`, Science, 4 / 4 copies → submit | Book saved, table refreshed, success toast | Created `BK-021`, toast "Book added", row visible, persisted to `library_books` | **Pass** |
| 4 | Edit an existing book | Row action → Edit, total 4 → 5, available 4 → 5 | Book updated and stock reflected | Saved, table and stored record show 5 total / 5 available, toast "Book updated" | **Pass** |
| 5 | Check out an available book | Checkout → Aarav Sharma → *Library Science Handbook* → Confirm checkout → Issue loan | Confirmation modal lists student/book/due date; loan created | Modal correct, `LN-2016` created, toast "Checked out successfully … Due 15 Dec 2026" | **Pass** |
| 6 | Verify available copies decrease by one | Read the book after checkout | 5 available → 4 | Stored and displayed availability became 4; copies-on-loan increased | **Pass** |
| 7 | View the student's borrowing record | Sign out → sign in as `aarav.sharma` / `student123` → My Borrowed Books | Only Aarav's current loans and history are visible | 2 current loans before the test checkout, then 3; no other student's data exposed | **Pass** |
| 8 | Verify the due date | Checkout summary / active loan row / history | Checkout date + 21-day loan period | 24 Nov 2026 + 21 = **15 Dec 2026** everywhere (summary, modal, loan record, loans table) | **Pass** |
| 9 | Demonstrate an overdue loan using fixed test data | Dashboard → Overdue alerts; Active Loans → Overdue filter | Overdue loans identified by due date vs today | 4 seeded active loans are overdue (Educated 9 days, Clean Code 6 days, Atomic Habits 4 days, Salt Fat Acid Heat 1 day); dashboard, sidebar badge and bell all count 4 | **Pass** |
| 10 | Return a book | Active Loans → Return book → Confirm return | Loan closed, return date recorded, one copy restored | Return recorded, return date 24 Nov 2026, available returned to 5, table row removed | **Pass** |
| 11 | Verify available copies increase by one | Inspect book/stock after the return | 4 → 5 | Stored availability 5 of 5; active loan total dropped 16 → 15 | **Pass** |
| 12 | Attempt to return the same book again | Call `LMS.Loans.returnBook('LN-2016')` again | Rejected, no stock change | `ValidationError: This loan has already been returned. Duplicate returns are not allowed.` UI no longer offers the action | **Pass** |
| 13 | Attempt to check out an unavailable book | Checkout → select a student → *Educated* (0/2) | Blocked with explanation | Summary shows "No copies of this book are currently available.", Confirm checkout disabled; direct domain call also rejects (`ValidationError`) with stock unchanged | **Pass** |
| 14 | Sign in as a student | Profile menu → Sign out → student credentials (`aarav.sharma` / `student123`) | Login accepted; student view and navigation update | Navigated to My Borrowed Books; navigation reduced to Dashboard / Book Catalogue / My Borrowed Books; Aarav profile and toast shown | **Pass** |
| 15 | Attempt a librarian-only action | Open `pages/inventory.html` directly as student; call `Books.create` and `Loans.returnBook` | Blocked | "Librarian access required" panel, no inventory rows initialised, both calls throw `PermissionError` | **Pass** |
| 16 | Verify the action is blocked | Inspect storage after the attempts | No new book, no loan change | `library_books` count unchanged; `LN-2001` remained active | **Pass** |
| 17 | Refresh and verify persistence | Reload after add/edit/checkout/return | All changes survive | Reloaded inventory: 21 books including `BK-021`; `LN-2016` still returned; availability 5; role persisted | **Pass** |
| 18 | Repeat the main workflow at mobile width | 390 × 844: open drawer, checkout a student/book, confirm, open Active Loans, return the same book | Same result; usable layout; no page-level horizontal scroll | Checkout and return completed at 390 px; drawer opened/closed with backdrop and body scroll lock; toasts and modals usable; document `scrollWidth` 379 = viewport width (no page overflow), tables scroll inside their own container | **Pass** |

### Screenshot evidence

| View | File |
| --- | --- |
| Desktop dashboard (1440 × 1000) | `assets/images/dashboard-desktop.png` |
| Desktop catalogue (1440 × 1000) | `assets/images/catalogue-desktop.png` |
| Mobile dashboard (390 × 844) | `assets/images/dashboard-mobile.png` |

---

## Inventory & validation edge cases

| Case | Input | Expected | Status |
|---|---|---|---|
| Empty required fields | Submit the add-book form untouched | Field errors for title, author, ISBN and category; no record created | **Pass** |
| Duplicate ISBN | `978-1-786-89273-7` (hyphenated form of an existing ISBN) | Rejected: "Another book already uses this ISBN." | **Pass** |
| Invalid ISBN format | e.g. `12345` or a 13-digit number not starting 978/979 | Rejected with an ISBN-specific message | **Pass** |
| Negative / fractional copies | `-1`, `2.5` | Rejected as non-negative whole numbers | **Pass** |
| Available > total | total 2, available 5 | Rejected | **Pass** |
| Total below copies on loan | *Educated* (2 active loans) edited to 1 total | Rejected with the active-loan rule message | **Pass** |
| Archive with active loans | *Educated* → Archive | Blocked: "still has 2 active loans" | **Pass** |
| Archive safe book | Book with no active loans → Archive | Confirmation modal, then removed from catalogue but visible with "Archived" filter and restorable | **Pass** |
| Borrowing limit | Limit temporarily set to 2 for a student with 2 active loans | Checkout rejected with limit message; no stock change | **Pass** |
| Settings validation | Loan period `0` / limit `99` | Rejected with allowed ranges; stored settings unchanged | **Pass** — inline errors shown, settings stayed at 21 days / 4 books |

A defensive `Books.reconcile()` also runs on every boot: invalid availability (negative, fractional, greater than total minus active loans) is corrected instead of corrupting the dashboard.

---

## Sign-in & role checks (30 November 2026)

| Check | Result |
|---|---|
| Librarian entry (`index.html?role=librarian`) | Opens the sign-in page with the Librarian role preselected |
| Student entry (`index.html?role=student`) | Student role preselected and the username placeholder switches to student ID / email |
| Wrong password (`ava.mitchell` + `wrongpass`) | Rejected: “Incorrect password for ava.mitchell…” — no navigation, no authenticated session |
| Role mismatch (`ava.mitchell`, correct password, Student role) | Rejected: “This account is registered as a Librarian…” and the role group is highlighted |
| Librarian sign-in | Redirects to the dashboard with full navigation; the profile menu shows username `ava.mitchell` and a Sign out action |
| Student sign-in (`aarav.sharma` / `student123`, and the `STU-1001` ID) | Redirects to My Borrowed Books; sidebar limited to Dashboard, Catalogue and My Books; welcome toast names Aarav Sharma |
| Student direct access to `inventory.html` | “Librarian access required” panel; 0 inventory rows initialised |
| Sign out | Returns to the sign-in page (`index.html`); stored session has `authenticated: false` |
| Direct `dashboard.html` while signed out | Redirects to `index.html?next=dashboard.html` |
| Console / network | No console errors; every local CSS and JS module returned HTTP 200 |

The sign-in form was exercised in Chromium against the local server. Visual review of the new screen at every breakpoint was not performed in this pass.

---

## Sign-up checks (30 November 2026)

| Check | Result |
|---|---|
| Create a librarian account (`Jordan Lee` / `jordan.lee`) | Redirected to the dashboard already signed in; sidebar and profile menu show “Jordan Lee”; saved in `library_accounts` as `ACC-001` |
| Sign out, then sign in with the new account | `jordan.lee` plus the chosen password accepted; dashboard loads as Jordan Lee |
| Create a student account (`Priya Nair` / `priya.nair`) | Redirected to My Borrowed Books; new student record `STU-1009` created with no loans, so only that account's empty record is visible |
| Account type preselected (`signup.html?role=student`) | Student tab selected and the “student ID and empty library record” note shown |
| Duplicate username | Rejected with “already taken” for `jordan.lee` — username field highlighted, no account created |
| Password confirmation mismatch | Rejected: “The two passwords do not match.” — no account created |
| Role mismatch at sign-in (`jordan.lee` with Student selected) | Rejected: “This account is registered as a Librarian…” — no session stored |
| Console / network | No console errors during the sign-up and sign-in runs |

The accounts created during this pass were removed from the test browser afterwards; demo credentials were unchanged.

---

## Post-review regression checks (26 November 2026)

After removing unused helpers and moving the settings/export/reset guards into `storage.js`, the rules were exercised again against the running application:

| Check | Result |
|---|---|
| Availability consistency across all 20 stored books | No drift; every `availableCopies` equals `totalCopies − active loans`, and none is negative |
| Duplicate ISBN (hyphenated form) | Rejected: “Another book already uses this ISBN.” |
| Available copies above capacity | Rejected: “Available copies cannot exceed 0 (total minus copies on loan).” |
| Total copies below copies on loan | Rejected: “Total copies cannot be lower than the 2 copies currently on loan.” |
| Archive a title with active loans | Rejected: “Educated still has 2 active loans…” |
| Checkout an archived title | Rejected: “Archived books cannot be checked out.” |
| Checkout a zero-stock title | Rejected: “No copies of Educated are currently available.” |
| Checkout → stock decrement | `BK-019` went 2 → 1; loan `LN-2016` issued with due date 17 Dec 2026 (21-day period) |
| Same title twice for one student | Rejected: “Aarav Sharma already has a copy of this title on loan.” |
| Return → stock increment | Available 1 → 2; loan status `returned` with return date 26 Nov 2026 |
| Duplicate return | Rejected: “This loan has already been returned…” |
| Borrowing limit | Limit temporarily set to 2; checkout rejected with the limit message; no stock change |
| Student role: page access | Inventory, checkout, active loans, loan history and settings all denied; catalogue and My Books allowed; sidebar shows only Dashboard, Book Catalogue, My Borrowed Books |
| Student role: direct `inventory.html` | Restricted panel rendered, inventory table not initialised |
| Student role: book mutations | `create`, `update`, `archive` all throw `PermissionError` |
| Student role: loan mutations | `checkout` and `returnBook` throw `PermissionError` |
| Student role: settings/backup/reset | `Store.saveSettings`, `Store.exportData` and `Store.resetDemoData` now throw `PermissionError` at the storage boundary (previously only the page was protected) |
| Librarian settings flow | Settings page saved a 30-day period and restored 21 days; JSON export returned data |
| Restore demo data | Reset returned 20 stored books (19 active titles), 15 active loans, loan limit 4 and librarian role |
| JavaScript syntax | `node --check` passed for every file in `js/` |

**Cleanup:** demo data was reset after the checks, so the workspace is back to the curated dataset. The test loan `LN-2016` exists only during the test and is removed by the reset.

---

## Role & permission matrix

| Capability | Librarian | Student |
|---|---|---|
| View dashboard | ✅ role-aware operations view | ✅ personal portal view |
| Browse/search catalogue | ✅ | ✅ |
| Add / edit / archive books | ✅ | ❌ `PermissionError` + page guard |
| Check out books | ✅ | ❌ |
| Return books | ✅ | ❌ |
| View all students' loans | ✅ | ❌ |
| View own loans | — | ✅ |
| Loan history (all records) | ✅ | ❌ (own history inside My Books) |
| Settings / reset demo data | ✅ | ❌ |
| CSV export | ✅ | ✅ (own history only) |

Guards are implemented in `books.js`, `loans.js` and the page dispatcher, not only through hidden navigation.

---

## Responsive verification

| Width | Checks | Result |
|---|---|---|
| 1440 px | Sidebar + five-card dashboard grid, top-bar search, profile menu, catalogue grid | **Pass** — layout fits, no page overflow |
| 1280 px | Top bar with hidden breadcrumb, truncated profile name, five-card grid | **Pass** — fixed during QA (see below) |
| 390 px | Off-canvas sidebar, hamburger + backdrop, stacked page header/actions, two-column stat cards, one-column checkout, horizontally scrollable tables, full-width segmented filters | **Pass** — `scrollWidth` equals viewport width on dashboard, catalogue, inventory and active loans |
| Tablet breakpoints 576–991 px | CSS collapses the sidebar, two-column stat grids, stacked checkout/settings grids | **Implemented** — not inspected on a physical tablet (see limitations) |

---

## Fixes made during QA

1. **Top-bar squeeze at laptop widths.** Long breadcrumb + fixed search width wrapped the header title and pushed the right-hand controls. Added truncation, hid the breadcrumb below 1400 px and the title block below 576 px.
2. **Mobile page overflow on inventory/active loans.** A long page title in the top bar expanded the profile chip past the viewport. Fixed with min-width/overflow rules and a flex-safe top bar; verified `scrollWidth` equals client width afterward.
3. **Uneven stat-card baselines.** "Available copies" wrapped while other labels did not, misaligning values. Reduced label size and reserved a two-line label height.
4. **Mobile content padding.** `responsive.css` overrode the phone padding with the tablet value. Aligned it to 14 px.
5. **Generic domain error messages.** `Books.create/update` now surface the specific validation message (e.g. duplicate ISBN, total below on-loan count) instead of "Please fix the highlighted fields".

No console errors were recorded while exercising the flows; Bootstrap 5 and the icon/font CDNs returned HTTP 200.

---

## Not covered by this pass

- Real iOS/Android devices and touch-specific browser quirks (Chromium emulation was used at a 390 px viewport).
- Firefox and Safari.
- Automated unit/E2E tests (none are included; testing was manual, as permitted by the PRD).
- End-to-end file download verification for CSV/JSON backups (generation and toast behaviour are implemented; the download itself was not opened).
- Multiple simultaneous tabs or device-to-device synchronisation — localStorage has no concurrency model.
- Storage quota exhaustion behaviour (a warning is shown if `localStorage.setItem` throws).

---

## Final status

| Area | Status |
|---|---|
| Mandatory PRD features | Complete |
| Inventory invariants | Enforced and verified |
| Permission enforcement | Enforced in code and routes, verified |
| Persistence | Verified across reloads |
| Responsive behaviour | Desktop and mobile verified |
| Documentation | README + this file |
| Known blockers | None |
