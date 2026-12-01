/* ==========================================================================
   dashboard.js — role-aware dashboard (librarian operations / student view)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var root = null;
  var bound = false;

  function greeting() {
    var hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }

  function statCard(opts) {
    return '<div class="stat-card ' + (opts.accent || "") + '">' +
      '<div class="stat-top">' +
        "<div><div class=\"stat-label\">" + E(opts.label) + "</div></div>" +
        '<div class="stat-icon ' + (opts.tone || "") + '"><i class="bi ' + opts.icon + '"></i></div>' +
      "</div>" +
      '<div class="stat-value">' + opts.value + "</div>" +
      '<div class="stat-note">' + opts.note + "</div>" +
    "</div>";
  }

  function miniBook(book, subLabel) {
    return '<div class="mini-book">' +
      '<span class="mini-cover cover-' + Util.coverTone(book) + '">' + E(Util.initials(book.title)) + "</span>" +
      '<div class="mb-body">' +
        '<div class="mb-title clamp-1">' + E(book.title) + "</div>" +
        '<div class="mb-sub clamp-1">' + E(book.author) + (subLabel ? " · " + E(subLabel) : "") + "</div>" +
      "</div>" +
      UI.availabilityBadge(book) +
    "</div>";
  }

  function quickActions(isLibrarian) {
    if (!isLibrarian) {
      return '<div class="quick-actions">' +
        '<a class="quick-action teal" href="catalogue.html"><span class="qa-ico"><i class="bi bi-collection"></i></span>' +
          '<span class="qa-text">Browse catalogue<small>Search every title</small></span></a>' +
        '<a class="quick-action" href="my-books.html"><span class="qa-ico"><i class="bi bi-bookmark-heart"></i></span>' +
          '<span class="qa-text">My borrowed books<small>Due dates &amp; history</small></span></a>' +
        '<a class="quick-action green" href="catalogue.html?availability=available"><span class="qa-ico"><i class="bi bi-check2-circle"></i></span>' +
          '<span class="qa-text">Available now<small>Ready to borrow</small></span></a>' +
        '<a class="quick-action coral" href="my-books.html#current"><span class="qa-ico"><i class="bi bi-clock-history"></i></span>' +
          '<span class="qa-text">Check due dates<small>Stay ahead of returns</small></span></a>' +
      "</div>";
    }
    return '<div class="quick-actions">' +
      '<a class="quick-action" href="inventory.html#add-book"><span class="qa-ico"><i class="bi bi-plus-lg"></i></span>' +
        '<span class="qa-text">Add new book<small>Grow the catalogue</small></span></a>' +
      '<a class="quick-action teal" href="checkout.html"><span class="qa-ico"><i class="bi bi-bag-check"></i></span>' +
        '<span class="qa-text">Check out book<small>Issue a new loan</small></span></a>' +
      '<a class="quick-action green" href="active-loans.html"><span class="qa-ico"><i class="bi bi-arrow-return-left"></i></span>' +
        '<span class="qa-text">Record return<small>Process a return</small></span></a>' +
      '<a class="quick-action coral" href="catalogue.html"><span class="qa-ico"><i class="bi bi-collection"></i></span>' +
        '<span class="qa-text">View catalogue<small>Browse the collection</small></span></a>' +
    "</div>";
  }

  function activityFeed(events) {
    if (!events.length) {
      return UI.emptyState({
        compact: true,
        icon: "bi-activity",
        title: "No circulation activity yet",
        message: "Checkouts and returns will appear here as they happen."
      });
    }
    return '<div class="activity-list">' + events.map(function (event) {
      var isReturn = event.type === "return";
      var tone = isReturn ? "return" : (event.status === "overdue" ? "overdue" : "");
      return '<div class="activity-item">' +
        '<div class="a-ico ' + tone + '"><i class="bi ' + (isReturn ? "bi-arrow-return-left" : "bi-box-arrow-up-right") + '"></i></div>' +
        '<div class="a-body">' +
          '<div class="a-title"><b>' + E(event.studentName) + "</b> " + (isReturn ? "returned" : "checked out") +
            ' <b>' + E(event.bookTitle) + "</b></div>" +
          '<div class="a-meta">' +
            "<span>" + E(Util.fmtDate(event.date)) + "</span><span class=\"dot\"></span>" +
            "<span>" + (isReturn ? "Return" : "Checkout") + "</span><span class=\"dot\"></span>" +
            "<span>" + E(event.studentCode) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="a-side">' + UI.statusBadge(event.status) + "</div>" +
      "</div>";
    }).join("") + "</div>";
  }

  function collectionHealth(books, loanStats, archivedCount) {
    var totalCopies = books.totalCopies;
    var availablePct = totalCopies > 0 ? Math.round((books.availableCopies / totalCopies) * 100) : 0;
    var gradient = totalCopies > 0
      ? "conic-gradient(var(--teal) 0 " + availablePct + "%, #6366f1 " + availablePct + "% 100%)"
      : "conic-gradient(#e2e8f0 0 100%)";

    return '<div class="health-widget">' +
      '<div class="donut" style="background:' + gradient + '" role="img" aria-label="' + availablePct + '% of all copies are available">' +
        '<div class="donut-inner"><div class="num">' + availablePct + '%</div><div class="cap">Available</div></div>' +
      "</div>" +
      '<div class="legend">' +
        '<div class="legend-item"><span class="swatch teal"></span><span class="lg-lbl">Available copies</span><span class="lg-val">' + books.availableCopies + "</span></div>" +
        '<div class="legend-item"><span class="swatch indigo"></span><span class="lg-lbl">On loan</span><span class="lg-val">' + (books.totalCopies - books.availableCopies) + "</span></div>" +
        '<div class="legend-item"><span class="swatch coral"></span><span class="lg-lbl">Overdue loans</span><span class="lg-val">' + loanStats.overdue + "</span></div>" +
        '<div class="legend-item"><span class="swatch slate"></span><span class="lg-lbl">Archived titles</span><span class="lg-val">' + archivedCount + "</span></div>" +
      "</div>" +
    "</div>";
  }

  function categoryDistribution(categories) {
    if (!categories.length) {
      return UI.emptyState({ compact: true, icon: "bi-pie-chart", title: "No categories yet", message: "Add books to see the category split." });
    }
    var max = Math.max.apply(null, categories.map(function (item) { return item.titles; }));
    return '<div class="stack-sm">' + categories.slice(0, 7).map(function (item) {
      var width = Math.max(6, Math.round((item.titles / max) * 100));
      return '<div class="meter-row">' +
        '<span class="label">' + E(item.category) + "</span>" +
        '<div class="track"><span class="fill" style="width:' + width + '%"></span></div>' +
        '<span class="val">' + item.titles + " " + Util.pluralize(item.titles, "title") + "</span>" +
      "</div>";
    }).join("") + "</div>";
  }

  function heroAlerts(loanStats) {
    return '<div class="hero-figure">' +
      '<div class="hero-metric"><div class="label">Overdue loans</div>' +
        '<div class="value">' + loanStats.overdue + " " + (loanStats.overdue ? '<small>needs action</small>' : '<small>all clear</small>') + "</div></div>" +
      '<div class="hero-metric"><div class="label">Due this week</div><div class="value">' + loanStats.dueSoon + "</div></div>" +
    "</div>";
  }

  function renderLibrarian(user) {
    var books = LMS.Books.stats();
    var loanStats = LMS.Loans.stats();
    var archivedCount = LMS.Books.all({ includeArchived: true }).filter(function (book) { return book.archived; }).length;
    var categories = LMS.Books.byCategory();
    var availablePct = books.totalCopies > 0 ? Math.round((books.availableCopies / books.totalCopies) * 100) : 0;

    var recentlyAdded = LMS.Books.all().sort(function (a, b) {
      return String(b.addedAt).localeCompare(String(a.addedAt));
    }).slice(0, 4);

    var unavailable = LMS.Books.all().filter(function (book) { return book.availableCopies <= 0; }).slice(0, 4);

    var overdue = LMS.Loans.list(function (loan) { return loan.computedStatus === "overdue"; })
      .sort(function (a, b) { return a.dueDate.localeCompare(b.dueDate); });

    var events = LMS.Loans.recentActivity(6);
    var active = LMS.Loans.active();
    var dueThisWeek = active.filter(function (loan) {
      var delta = Util.diffDays(Util.todayISO(), loan.dueDate);
      return delta >= 0 && delta <= 7;
    }).length;

    var overdueRows = overdue.slice(0, 4).map(function (loan) {
      return '<div class="overdue-row">' +
        UI.avatar(loan.studentName, { size: "sm" }) +
        '<div class="o-body">' +
          '<div class="o-title clamp-1">' + E(loan.bookTitle) + "</div>" +
          '<div class="o-sub">' + E(loan.studentName) + " · " + loan.daysOverdue + " " + Util.pluralize(loan.daysOverdue, "day") + " overdue</div>" +
        "</div>" +
        '<button type="button" class="btn btn-sm btn-success-soft" data-return-loan="' + E(loan.id) + '">' +
          '<i class="bi bi-arrow-return-left"></i>Return</button>' +
      "</div>";
    }).join("");

    root.innerHTML =
      '<div class="dash-hero">' +
        '<div class="hero-text">' +
          '<div class="hero-eyebrow"><i class="bi bi-stars"></i>Circulation overview</div>' +
          "<h1>" + greeting() + ", " + E(user.name.split(" ")[0]) + "</h1>" +
          "<p>" + (loanStats.overdue
            ? loanStats.overdue + " " + Util.pluralize(loanStats.overdue, "loan") + " " + Util.pluralize(loanStats.overdue, "is", "are") + " overdue and " + dueThisWeek + " due within a week. Keep the shelves moving."
            : "Everything is on schedule. " + dueThisWeek + " " + Util.pluralize(dueThisWeek, "loan") + " due within the next week.") + "</p>" +
        "</div>" +
        '<div class="hero-actions">' +
          '<a class="btn btn-teal" href="checkout.html"><i class="bi bi-bag-check"></i>Checkout a book</a>' +
          '<a class="btn btn-soft" href="inventory.html#add-book"><i class="bi bi-plus-lg"></i>Add book</a>' +
        "</div>" +
        heroAlerts({ overdue: loanStats.overdue, dueSoon: dueThisWeek }) +
      "</div>" +

      '<div class="stat-grid">' +
        statCard({ label: "Total Books", value: books.titles, icon: "bi-book", note: "Across <strong>" + categories.length + "</strong> categories" }) +
        statCard({ label: "Total Copies", value: books.totalCopies, icon: "bi-layers", tone: "teal", note: "Physical collection size" }) +
        statCard({ label: "Available Copies", value: books.availableCopies, icon: "bi-check2-square", tone: "green", accent: "accent-teal", note: "<span class=\"trend\"><i class=\"bi bi-arrow-up-right\"></i>" + availablePct + "%</span> of all copies ready" }) +
        statCard({ label: "Active Loans", value: loanStats.active, icon: "bi-arrow-left-right", tone: "blue", accent: "accent-blue", note: "<strong>" + dueThisWeek + "</strong> due within 7 days" }) +
        statCard({ label: "Overdue Loans", value: loanStats.overdue, icon: "bi-exclamation-triangle", tone: "coral", accent: "accent-coral", note: loanStats.overdue ? "<span class=\"trend coral\"><i class=\"bi bi-exclamation-circle\"></i>Action required</span>" : "<span class=\"trend\"><i class=\"bi bi-check2\"></i>All returned on time</span>" }) +
      "</div>" +

      '<div class="section-card mb-3"><div class="section-body">' + quickActions(true) + "</div></div>" +

      '<div class="row g-3 mb-3">' +
        '<div class="col-xl-7">' +
          '<div class="section-card h-100">' +
            '<div class="section-head"><div><div class="section-title">Recent activity</div>' +
              '<div class="section-sub">Latest checkouts and returns across the library</div></div>' +
              '<div class="spacer"></div><a href="loan-history.html" class="btn btn-sm btn-ghost">View all <i class="bi bi-arrow-right"></i></a></div>' +
            '<div class="section-body">' + activityFeed(events) + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="col-xl-5">' +
          '<div class="section-card h-100">' +
            '<div class="section-head"><div><div class="section-title">Collection health</div>' +
              '<div class="section-sub">Availability across all copies</div></div></div>' +
            '<div class="section-body">' + collectionHealth(books, loanStats, archivedCount) + "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="row g-3 mb-3">' +
        '<div class="col-xl-5">' +
          '<div class="section-card h-100">' +
            '<div class="section-head"><div><div class="section-title">Overdue alerts</div>' +
              '<div class="section-sub">Follow up at the circulation desk</div></div>' +
              '<div class="spacer"></div><span class="badge-soft overdue"><i class="bi bi-exclamation-triangle"></i>' + loanStats.overdue + "</span></div>" +
            '<div class="section-body">' + (overdueRows ||
              '<div class="notice success"><i class="bi bi-check2-circle"></i><div><strong>No overdue loans.</strong> Every borrowed copy is within its due date.</div></div>') +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="col-xl-4">' +
          '<div class="section-card h-100">' +
            '<div class="section-head"><div><div class="section-title">Recently added</div>' +
              '<div class="section-sub">Newest titles on the shelves</div></div></div>' +
            '<div class="section-body">' + (recentlyAdded.map(function (book) {
              return miniBook(book, Util.fmtDate(book.addedAt));
            }).join("") || UI.emptyState({ compact: true, icon: "bi-journal-plus", title: "No books yet", message: "Add your first title from Inventory." })) +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="col-xl-3">' +
          '<div class="section-card h-100">' +
            '<div class="section-head"><div><div class="section-title">Unavailable now</div>' +
              '<div class="section-sub">All copies on loan</div></div></div>' +
            '<div class="section-body">' + (unavailable.map(function (book) {
              return '<div class="mini-book"><span class="mini-cover cover-' + Util.coverTone(book) + '">' +
                E(Util.initials(book.title)) + '</span><div class="mb-body"><div class="mb-title clamp-1">' +
                E(book.title) + '</div><div class="mb-sub">' + book.availableCopies + " of " + book.totalCopies + " available</div></div></div>";
            }).join("") || '<div class="notice success" style="font-size:11.8px"><i class="bi bi-check2"></i><div>Every title has at least one copy available.</div></div>') +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +

      '<div class="section-card">' +
        '<div class="section-head"><div><div class="section-title">Category distribution</div>' +
          '<div class="section-sub">Titles per category · ' + books.titles + " active " + Util.pluralize(books.titles, "title") + "</div></div>" +
          '<div class="spacer"></div><a href="catalogue.html" class="btn btn-sm btn-outline-soft"><i class="bi bi-collection"></i>Open catalogue</a></div>' +
        '<div class="section-body">' + categoryDistribution(categories) + "</div>" +
      "</div>";
  }

  function renderStudent(user) {
    var loans = LMS.Loans.list(function (loan) { return loan.studentId === user.id; });
    var active = loans.filter(function (loan) { return LMS.Loans.isActive(loan); });
    var overdue = active.filter(function (loan) { return loan.computedStatus === "overdue"; });
    var dueSoon = active.filter(function (loan) { return loan.computedStatus === "due-soon"; });
    var history = loans.filter(function (loan) { return !LMS.Loans.isActive(loan); })
      .sort(function (a, b) { return String(b.returnDate).localeCompare(String(a.returnDate)); });

    var settings = LMS.Store.getSettings();
    var loanDays = Number(settings.loanPeriodDays) || 21;

    var recentBooks = LMS.Books.all().sort(function (a, b) {
      return String(b.addedAt).localeCompare(String(a.addedAt));
    }).slice(0, 4);

    var loanCards = active.slice(0, 3).map(function (loan) {
      var elapsed = Math.max(0, Util.diffDays(loan.checkoutDate, Util.todayISO()));
      var pct = Math.min(100, Math.round((elapsed / loanDays) * 100));
      var tone = loan.computedStatus === "overdue" ? "overdue" : (loan.computedStatus === "due-soon" ? "soon" : "");
      return '<div class="col-md-6 col-xl-4"><div class="my-loan-card ' + (loan.computedStatus === "overdue" ? "is-overdue" : "") + '">' +
        '<div class="ml-head">' +
          '<span class="mini-cover cover-' + Util.coverTone(loan.book || {}) + '">' + E(Util.initials(loan.bookTitle)) + "</span>" +
          '<div style="min-width:0"><div class="ml-title clamp-2">' + E(loan.bookTitle) + '</div><div class="ml-author">' + E(loan.bookAuthor) + "</div></div>" +
          '<div class="ms-auto">' + UI.statusBadge(loan.computedStatus) + "</div>" +
        "</div>" +
        '<div><div class="flex-between text-tiny text-muted-soft" style="margin-bottom:5px"><span>' + E(UI.dueLabel(loan)) + "</span><span>" + pct + "% of loan</span></div>" +
        '<div class="progress-thin"><span class="' + tone + '" style="width:' + pct + '%"></span></div></div>' +
        '<div class="ml-meta">' +
          '<div><div class="k">Checked out</div><div class="v">' + E(Util.fmtDate(loan.checkoutDate)) + "</div></div>" +
          '<div><div class="k">Due date</div><div class="v">' + E(Util.fmtDate(loan.dueDate)) + "</div></div>" +
        "</div>" +
      "</div></div>";
    }).join("");

    root.innerHTML =
      '<div class="dash-hero">' +
        '<div class="hero-text">' +
          '<div class="hero-eyebrow"><i class="bi bi-mortarboard"></i>Student portal</div>' +
          "<h1>" + greeting() + ", " + E(user.name.split(" ")[0]) + "</h1>" +
          "<p>" + (overdue.length
            ? "<strong style=\"color:#fecdd3\">" + overdue.length + " " + Util.pluralize(overdue.length, "book") + " overdue.</strong> Please return " + (overdue.length > 1 ? "them" : "it") + " to the circulation desk as soon as possible."
            : active.length
              ? "You have " + active.length + " " + Util.pluralize(active.length, "book") + " on loan and " + history.length + " in your reading history. Keep an eye on your due dates."
              : "You have no books on loan right now. Browse the catalogue to find your next read.") + "</p>" +
        "</div>" +
        '<div class="hero-actions">' +
          '<a class="btn btn-teal" href="catalogue.html"><i class="bi bi-collection"></i>Browse catalogue</a>' +
          '<a class="btn btn-soft" href="my-books.html"><i class="bi bi-bookmark-heart"></i>My borrowed books</a>' +
        "</div>" +
        '<div class="hero-figure">' +
          '<div class="hero-metric"><div class="label">Borrowing limit</div><div class="value">' + active.length + " / " + settings.maxLoansPerStudent + "</div></div>" +
          '<div class="hero-metric"><div class="label">Books read</div><div class="value">' + history.length + "</div></div>" +
        "</div>" +
      "</div>" +

      '<div class="stat-grid stat-grid-4">' +
        statCard({ label: "Active Loans", value: active.length, icon: "bi-arrow-left-right", tone: "blue", accent: "accent-blue", note: "Borrowed and not yet returned" }) +
        statCard({ label: "Due Soon", value: dueSoon.length, icon: "bi-clock", tone: "amber", note: "Return before the due date" }) +
        statCard({ label: "Overdue", value: overdue.length, icon: "bi-exclamation-triangle", tone: "coral", accent: "accent-coral", note: overdue.length ? "Visit the circulation desk" : "Nothing overdue" }) +
        statCard({ label: "Completed Reads", value: history.length, icon: "bi-check2-circle", tone: "green", accent: "accent-teal", note: history.filter(function (loan) { return loan.returnDate <= loan.dueDate; }).length + " returned on time" }) +
      "</div>" +

      '<div class="student-banner mb-3">' +
        UI.avatar(user.name, { size: "lg", tone: "teal" }) +
        "<div><div class=\"sb-name\">" + E(user.name) + "</div>" +
          '<div class="sb-meta">' + E(user.studentId) + " · " + E(user.course) + " · Year " + E(user.year) + " · " + E(user.email) + "</div></div>" +
        '<div class="sb-stats">' +
          '<div class="sb-stat"><div class="v">' + active.length + "</div><div class=\"l\">On loan</div></div>" +
          '<div class="sb-stat"><div class="v">' + (settings.maxLoansPerStudent - active.length) + "</div><div class=\"l\">Slots free</div></div>" +
          '<div class="sb-stat"><div class="v">' + history.length + "</div><div class=\"l\">Returned</div></div>" +
        "</div>" +
      "</div>" +

      '<div class="section-card mb-3"><div class="section-body">' + quickActions(false) + "</div></div>" +

      '<div class="section-head" style="padding-left:0;border:0;padding-bottom:10px"><div>' +
        '<div class="section-title">Current loans</div><div class="section-sub">Your books and due dates</div></div>' +
        '<div class="spacer"></div><a class="btn btn-sm btn-outline-soft" href="my-books.html">See all</a></div>' +
      '<div class="row g-3 mb-3">' + (loanCards ||
        '<div class="col-12">' + UI.emptyState({
          icon: "bi-book",
          title: "No books on loan",
          message: "When you borrow a book from the circulation desk, it will appear here with its due date.",
          action: '<a href="catalogue.html" class="btn btn-brand"><i class="bi bi-collection"></i>Browse catalogue</a>'
        }) + "</div>") + "</div>" +

      '<div class="row g-3">' +
        '<div class="col-lg-7"><div class="section-card h-100">' +
          '<div class="section-head"><div><div class="section-title">Recently added books</div>' +
            '<div class="section-sub">Fresh arrivals in the library</div></div></div>' +
          '<div class="section-body">' + (recentBooks.map(function (book) {
            return '<div class="mini-book"><span class="mini-cover cover-' + Util.coverTone(book) + '">' +
              E(Util.initials(book.title)) + '</span><div class="mb-body"><div class="mb-title clamp-1">' +
              E(book.title) + '</div><div class="mb-sub clamp-1">' + E(book.author) + " · " + E(book.category) +
              '</div></div><a href="catalogue.html?q=' + encodeURIComponent(book.title) + '" class="btn btn-sm btn-ghost" aria-label="View ' +
              E(book.title) + '"><i class="bi bi-arrow-right"></i></a></div>';
          }).join("") || UI.emptyState({ compact: true, icon: "bi-journal-plus", title: "Catalogue is empty", message: "Ask a librarian to add titles." })) + "</div>" +
        "</div></div>" +
        '<div class="col-lg-5"><div class="section-card h-100">' +
          '<div class="section-head"><div><div class="section-title">Reading history</div>' +
            '<div class="section-sub">Returned books</div></div>' +
            '<div class="spacer"></div><a class="btn btn-sm btn-ghost" href="my-books.html#history">View all</a></div>' +
          '<div class="section-body">' + (history.length ? '<div class="timeline">' + history.slice(0, 4).map(function (loan) {
            return '<div class="timeline-item ' + (loan.returnDate > loan.dueDate ? "late" : "done") + '">' +
              '<div class="fw-800" style="font-size:12.3px">' + E(loan.bookTitle) + "</div>" +
              '<div class="text-muted-soft text-tiny">Returned ' + E(Util.fmtDate(loan.returnDate)) +
              (loan.returnDate > loan.dueDate ? " · late" : " · on time") + "</div></div>";
          }).join("") + "</div>" : UI.emptyState({
            compact: true, icon: "bi-clock-history", title: "No history yet",
            message: "Books you return will be listed here."
          })) + "</div>" +
        "</div></div>" +
      "</div>" +

      '<div class="notice info mt-3"><i class="bi bi-shield-lock"></i><div>' +
        "<strong>Student view.</strong> Catalogue browsing and your own borrowing records only. " +
        "Adding books, editing inventory and issuing or returning loans are librarian actions and are blocked in this role.</div>" +
      "</div>";
  }

  function render() {
    if (!root) return;
    var user = LMS.Permissions.getUser();
    if (LMS.Permissions.isLibrarian()) renderLibrarian(user);
    else renderStudent(user);
  }

  function bind() {
    if (bound || !root) return;
    bound = true;

    root.addEventListener("click", function (event) {
      var button = event.target.closest("[data-return-loan]");
      if (!button) return;

      var loanId = button.getAttribute("data-return-loan");
      var loan = LMS.Loans.get(loanId);
      if (!loan) {
        LMS.Toast.error("Loan not found", "That loan record no longer exists.");
        render();
        return;
      }

      var enriched = LMS.Loans.enrich(loan);

      LMS.Confirm.ask({
        title: "Record this return?",
        subtitle: "Loan " + loan.id,
        message: "Confirm that the physical copy has been handed back at the desk.",
        summary: '<div class="confirm-summary">' +
          '<div class="row-line"><span>Book</span><span>' + E(enriched.bookTitle) + "</span></div>" +
          '<div class="row-line"><span>Student</span><span>' + E(enriched.studentName) + "</span></div>" +
          '<div class="row-line"><span>Due date</span><span>' + E(Util.fmtDate(loan.dueDate)) + "</span></div>" +
          '<div class="row-line"><span>Status</span><span>' + (enriched.daysOverdue ? enriched.daysOverdue + " days overdue" : "On time") + "</span></div>" +
        "</div>",
        confirmText: "Confirm return",
        tone: "teal",
        icon: "bi-arrow-return-left"
      }).then(function (confirmed) {
        if (!confirmed) return;
        try {
          LMS.Loans.returnBook(loanId);
          LMS.Toast.success("Book returned", "\u201c" + enriched.bookTitle + "\u201d is back on the shelf and one copy was restored.");
          render();
        } catch (error) {
          LMS.Toast.error("Return blocked", error.message);
        }
      });
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages.dashboard = {
    init: function () {
      root = document.getElementById("dashboardRoot");
      if (!root) return;
      render();
      bind();
    },
    render: render
  };
})(window.LMS = window.LMS || {});
