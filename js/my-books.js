/* ==========================================================================
   my-books.js — student portal: own current loans and borrowing history
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var filter = "all";
  var term = "";
  var bound = false;
  var els = {};

  function cacheEls() {
    els.profile = document.getElementById("myBooksProfile");
    els.alert = document.getElementById("myBooksAlert");
    els.current = document.getElementById("myCurrentLoans");
    els.historyBody = document.getElementById("myHistoryBody");
    els.historyCount = document.getElementById("myHistoryCount");
    els.historyEmpty = document.getElementById("myHistoryEmpty");
    els.historySearch = document.getElementById("myHistorySearch");
    els.historyStatus = document.getElementById("myHistoryStatus");
  }

  function myLoans() {
    var user = LMS.Permissions.getUser();
    return LMS.Loans.list(function (loan) { return loan.studentId === user.id; });
  }

  function renderProfile() {
    var user = LMS.Permissions.getUser();
    var loans = myLoans();
    var active = loans.filter(function (loan) { return LMS.Loans.isActive(loan); });
    var settings = LMS.Store.getSettings();
    var overdue = active.filter(function (loan) { return loan.computedStatus === "overdue"; });

    els.profile.innerHTML =
      '<div class="d-flex flex-wrap align-items-center gap-3">' +
        UI.avatar(user.name, { size: "xl", tone: "teal" }) +
        '<div style="min-width:0"><div class="page-title" style="font-size:1.4rem">' + E(user.name) + "</div>" +
          '<div class="sb-meta">' + E(user.studentId) + " · " + E(user.course) + " · Year " + E(user.year) + "</div>" +
          '<div class="sb-meta">' + E(user.email) + "</div>" +
        "</div>" +
        '<div class="sb-stats">' +
          '<div class="sb-stat"><div class="v">' + active.length + "</div><div class=\"l\">On loan</div></div>" +
          '<div class="sb-stat"><div class="v">' + Math.max(0, settings.maxLoansPerStudent - active.length) + "</div><div class=\"l\">Slots free</div></div>" +
          '<div class="sb-stat"><div class="v" style="color:' + (overdue.length ? "var(--red)" : "var(--green)") + '">' + overdue.length + "</div><div class=\"l\">Overdue</div></div>" +
        "</div>" +
      "</div>";

    els.alert.innerHTML = overdue.length
      ? '<div class="notice danger"><i class="bi bi-exclamation-triangle"></i><div>' +
          "<strong>" + overdue.length + " " + Util.pluralize(overdue.length, "book") + " overdue.</strong> " +
          "Return " + (overdue.length > 1 ? "them" : "it") + " at the circulation desk to clear your record. " +
          "Students cannot mark returns themselves.</div></div>"
      : '<div class="notice info"><i class="bi bi-info-circle"></i><div>' +
          "To borrow or return a book, visit the circulation desk. This portal is read-only for students.</div></div>";
  }

  function loanCard(loan) {
    var settings = LMS.Store.getSettings();
    var loanDays = Number(settings.loanPeriodDays) || 21;
    var elapsed = Math.max(0, Util.diffDays(loan.checkoutDate, Util.todayISO()));
    var pct = Math.min(100, Math.round((elapsed / loanDays) * 100));
    var overdue = loan.computedStatus === "overdue";
    var soon = loan.computedStatus === "due-soon";
    var tone = overdue ? "overdue" : (soon ? "soon" : "");

    return '<div class="col-md-6 col-xl-4"><article class="my-loan-card ' + (overdue ? "is-overdue" : "") + '">' +
      '<div class="ml-head">' +
        '<span class="mini-cover cover-' + Util.coverTone(loan.book || {}) + '">' + E(Util.initials(loan.bookTitle)) + "</span>" +
        '<div style="min-width:0"><div class="ml-title clamp-2">' + E(loan.bookTitle) + "</div>" +
          '<div class="ml-author">' + E(loan.bookAuthor) + "</div></div>" +
        '<div class="ms-auto">' + UI.statusBadge(loan.computedStatus) + "</div>" +
      "</div>" +
      '<div><div class="flex-between text-tiny text-muted-soft" style="margin-bottom:5px">' +
        "<span>" + E(UI.dueLabel(loan)) + "</span><span>" + pct + "% of loan</span></div>" +
        '<div class="progress-thin"><span class="' + tone + '" style="width:' + pct + '%"></span></div></div>' +
      '<div class="ml-meta">' +
        '<div><div class="k">Checked out</div><div class="v">' + E(Util.fmtDate(loan.checkoutDate)) + "</div></div>" +
        '<div><div class="k">Due date</div><div class="v">' + E(Util.fmtDate(loan.dueDate)) + "</div></div>" +
        '<div><div class="k">Loan ID</div><div class="v">' + E(loan.id) + "</div></div>" +
        '<div><div class="k">Shelf</div><div class="v">' + E(loan.book ? loan.book.category : "—") + "</div></div>" +
      "</div>" +
      (overdue
        ? '<div class="notice danger" style="padding:8px 10px;font-size:11.4px"><i class="bi bi-exclamation-circle"></i><div>' +
          loan.daysOverdue + " " + Util.pluralize(loan.daysOverdue, "day") + " overdue — please return.</div></div>"
        : "") +
    "</article></div>";
  }

  function renderCurrent() {
    var active = myLoans().filter(function (loan) { return LMS.Loans.isActive(loan); })
      .sort(function (a, b) { return a.dueDate.localeCompare(b.dueDate); });

    if (!active.length) {
      els.current.innerHTML = '<div class="col-12">' + UI.emptyState({
        icon: "bi-book",
        title: "You have no books on loan",
        message: "Visit the circulation desk to borrow a title, then track its due date here.",
        action: '<a href="catalogue.html" class="btn btn-brand"><i class="bi bi-collection"></i>Browse the catalogue</a>'
      }) + "</div>";
      return;
    }
    els.current.innerHTML = active.map(loanCard).join("");
  }

  function historyRows() {
    var user = LMS.Permissions.getUser();
    var list = LMS.Loans.list(function (loan) {
      return loan.studentId === user.id && !LMS.Loans.isActive(loan);
    }).filter(function (loan) {
      if (filter === "on-time" && loan.computedStatus !== "returned") return false;
      if (filter === "late" && loan.computedStatus !== "returned-late") return false;
      return LMS.Filters.match(loan, term, ["bookTitle", "bookAuthor", "id"]);
    });
    return list.sort(function (a, b) { return String(b.returnDate).localeCompare(String(a.returnDate)); });
  }

  function renderHistory() {
    var list = historyRows();
    var all = myLoans().filter(function (loan) { return !LMS.Loans.isActive(loan); });
    els.historyCount.innerHTML = "Showing <strong>" + list.length + "</strong> of " + all.length + " returned " +
      Util.pluralize(all.length, "book");

    if (!list.length) {
      els.historyBody.innerHTML = "";
      els.historyEmpty.classList.remove("d-none");
      els.historyEmpty.innerHTML = UI.emptyState({
        compact: true,
        icon: "bi-clock-history",
        title: all.length ? "No records match" : "No reading history yet",
        message: all.length
          ? "Adjust the search or status filter to see your returned books."
          : "Books you borrow and return will be listed here with their final status.",
        action: all.length
          ? '<button type="button" class="btn btn-brand" data-reset-my-history><i class="bi bi-arrow-counterclockwise"></i>Reset filters</button>'
          : ""
      });
      return;
    }

    els.historyEmpty.classList.add("d-none");
    els.historyBody.innerHTML = list.map(function (loan) {
      return "<tr>" +
        '<td><div class="cell-book"><span class="mini-cover cover-' + Util.coverTone(loan.book || {}) + '">' +
          E(Util.initials(loan.bookTitle)) + '</span><div class="meta"><div class="title clamp-1">' +
          E(loan.bookTitle) + '</div><div class="sub">' + E(loan.bookAuthor) + "</div></div></div></td>" +
        '<td class="nowrap">' + E(Util.fmtDate(loan.checkoutDate)) + "</td>" +
        '<td class="nowrap">' + E(Util.fmtDate(loan.dueDate)) + "</td>" +
        '<td class="nowrap">' + E(Util.fmtDate(loan.returnDate)) + "</td>" +
        '<td class="text-tiny ' + (loan.computedStatus === "returned-late" ? "text-danger" : "text-muted-soft") + '">' +
          (loan.computedStatus === "returned-late"
            ? "+" + Util.diffDays(loan.dueDate, loan.returnDate) + " days late"
            : "On time") + "</td>" +
        "<td>" + UI.statusBadge(loan.computedStatus) + "</td>" +
      "</tr>";
    }).join("");
  }

  function exportHistory() {
    var list = historyRows();
    if (!list.length) {
      LMS.Toast.warning("Nothing to export", "No returned books match the current filters.");
      return;
    }
    UI.exportCSV(
      "my-borrowing-history-" + Util.todayISO() + ".csv",
      ["Book", "Author", "Checkout Date", "Due Date", "Return Date", "Final Status"],
      list.map(function (loan) {
        return [loan.bookTitle, loan.bookAuthor, loan.checkoutDate, loan.dueDate, loan.returnDate,
          UI.STATUS_META[loan.computedStatus].label];
      })
    );
    LMS.Toast.success("History exported", list.length + " " + Util.pluralize(list.length, "record") + " written to CSV.");
  }

  function resetHistoryFilters() {
    filter = "all";
    term = "";
    els.historySearch.value = "";
    els.historyStatus.value = "all";
    renderHistory();
  }

  function bind() {
    if (bound) return;
    bound = true;

    els.historySearch.addEventListener("input", Util.debounce(function () {
      term = els.historySearch.value;
      renderHistory();
    }, 150));

    els.historyStatus.addEventListener("change", function () {
      filter = els.historyStatus.value;
      renderHistory();
    });

    var exportBtn = document.getElementById("exportMyHistory");
    if (exportBtn) exportBtn.addEventListener("click", exportHistory);

    document.getElementById("content").addEventListener("click", function (event) {
      if (event.target.closest("[data-reset-my-history]")) resetHistoryFilters();
    });
  }

  function renderAll() {
    renderProfile();
    renderCurrent();
    renderHistory();
  }

  LMS.pages = LMS.pages || {};
  LMS.pages["my-books"] = {
    init: function () {
      cacheEls();
      if (!els.profile) return;
      if (!LMS.Permissions.isStudent()) {
        LMS.Navigation.renderRestricted();
        return;
      }
      var user = LMS.Permissions.getUser();
      if (!user || !user.studentId) {
        document.getElementById("content").innerHTML = UI.emptyState({
          icon: "bi-person-x",
          title: "No student record",
          message: "This demo account has no matching student record. Reset the demo data from Settings."
        });
        return;
      }
      bind();
      renderAll();
    }
  };
})(window.LMS = window.LMS || {});
