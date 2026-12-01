/* ==========================================================================
   loan-history.js — completed loans with final status and CSV export
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var state = { term: "", filter: "all", sort: "returned-desc" };
  var bound = false;
  var els = {};

  function cacheEls() {
    els.body = document.getElementById("historyBody");
    els.count = document.getElementById("historyCount");
    els.empty = document.getElementById("historyEmpty");
    els.search = document.getElementById("historySearch");
    els.sort = document.getElementById("historySort");
    els.tabs = document.getElementById("historyStatusTabs");
  }

  function historyLoans() {
    return LMS.Loans.list(function (loan) { return !LMS.Loans.isActive(loan); });
  }

  function getResults() {
    var list = historyLoans().filter(function (loan) {
      if (state.filter === "on-time" && loan.computedStatus !== "returned") return false;
      if (state.filter === "late" && loan.computedStatus !== "returned-late") return false;
      return LMS.Filters.match(loan, state.term, ["id", "studentName", "studentCode", "bookTitle", "bookAuthor"]);
    });

    var accessors = {
      returned: function (loan) { return loan.returnDate; },
      checkout: function (loan) { return loan.checkoutDate; },
      due: function (loan) { return loan.dueDate; },
      student: function (loan) { return loan.studentName; },
      book: function (loan) { return loan.bookTitle; }
    };

    var parts = state.sort.split("-");
    var direction = parts.pop();
    return LMS.Filters.sort(list, parts.join("-"), direction, accessors);
  }

  function updateCounts() {
    var list = historyLoans();
    var counts = {
      all: list.length,
      "on-time": list.filter(function (loan) { return loan.computedStatus === "returned"; }).length,
      late: list.filter(function (loan) { return loan.computedStatus === "returned-late"; }).length
    };

    Object.keys(counts).forEach(function (key) {
      var node = document.getElementById("count-" + key);
      if (node) node.textContent = counts[key];
    });

    els.tabs.querySelectorAll("button").forEach(function (button) {
      var value = button.getAttribute("data-history-filter");
      button.classList.toggle("active", value === state.filter);
      button.setAttribute("aria-pressed", value === state.filter ? "true" : "false");
    });

    return counts;
  }

  function duration(loan) {
    var days = Util.diffDays(loan.checkoutDate, loan.returnDate);
    return Math.max(0, days) + " " + Util.pluralize(Math.max(0, days), "day");
  }

  function row(loan) {
    var late = loan.computedStatus === "returned-late";
    return "<tr>" +
      '<td><span class="code-pill">' + E(loan.id) + "</span></td>" +
      '<td><div class="d-flex align-items-center gap-2">' + UI.avatar(loan.studentName, { size: "sm" }) +
        '<div><div class="cell-strong">' + E(loan.studentName) + "</div>" +
        '<div class="text-tiny text-muted-soft">' + E(loan.studentCode) + "</div></div></div></td>" +
      '<td><div class="cell-book"><span class="mini-cover cover-' + Util.coverTone(loan.book || {}) + '">' +
        E(Util.initials(loan.bookTitle)) + '</span><div class="meta"><div class="title clamp-1">' +
        E(loan.bookTitle) + '</div><div class="sub">' + E(loan.bookAuthor) + "</div></div></div></td>" +
      '<td class="nowrap">' + E(Util.fmtDate(loan.checkoutDate)) + "</td>" +
      '<td class="nowrap">' + E(Util.fmtDate(loan.dueDate)) + "</td>" +
      '<td class="nowrap"><span class="fw-semibold" style="color:var(--green)">' + E(Util.fmtDate(loan.returnDate)) + "</span>" +
        '<div class="text-tiny text-muted-soft">' + E(duration(loan)) + " on loan</div></td>" +
      "<td>" + UI.statusBadge(loan.computedStatus) + "</td>" +
      '<td class="text-tiny ' + (late ? "text-danger" : "text-muted-soft") + ' nowrap">' +
        (late ? "+" + Util.diffDays(loan.dueDate, loan.returnDate) + " days" : "On time") + "</td>" +
    "</tr>";
  }

  function render() {
    var results = getResults();
    var counts = updateCounts();

    els.count.innerHTML = "Showing <strong>" + results.length + "</strong> of " + counts.all + " completed " +
      Util.pluralize(counts.all, "loan");

    if (!results.length) {
      els.body.innerHTML = "";
      els.empty.classList.remove("d-none");
      var filtered = state.term || state.filter !== "all";
      els.empty.innerHTML = UI.emptyState({
        icon: filtered ? "bi-funnel" : "bi-clock-history",
        title: filtered ? "No completed loans match" : "No loan history yet",
        message: filtered
          ? "Clear the filters to see every returned loan."
          : "Returned loans will appear here with their final status and return date.",
        action: filtered
          ? '<button type="button" class="btn btn-brand" data-reset-history><i class="bi bi-arrow-counterclockwise"></i>Reset filters</button>'
          : '<a href="active-loans.html" class="btn btn-brand"><i class="bi bi-arrow-left-right"></i>Go to active loans</a>'
      });
      return;
    }

    els.empty.classList.add("d-none");
    els.body.innerHTML = results.map(row).join("");
  }

  function resetFilters() {
    state = { term: "", filter: "all", sort: "returned-desc" };
    els.search.value = "";
    els.sort.value = "returned-desc";
    render();
  }

  function exportHistory() {
    var list = getResults();
    if (!list.length) {
      LMS.Toast.warning("Nothing to export", "No completed loans match the current filters.");
      return;
    }
    UI.exportCSV(
      "athenaeum-loan-history-" + Util.todayISO() + ".csv",
      ["Loan ID", "Student", "Student ID", "Book", "Checkout Date", "Due Date", "Return Date", "Final Status", "Days On Loan"],
      list.map(function (loan) {
        return [loan.id, loan.studentName, loan.studentCode, loan.bookTitle, loan.checkoutDate,
          loan.dueDate, loan.returnDate, UI.STATUS_META[loan.computedStatus].label,
          Util.diffDays(loan.checkoutDate, loan.returnDate)];
      })
    );
    LMS.Toast.success("History exported", list.length + " completed " + Util.pluralize(list.length, "loan") + " written to CSV.");
  }

  function bind() {
    if (bound) return;
    bound = true;

    els.search.addEventListener("input", Util.debounce(function () {
      state.term = els.search.value;
      render();
    }, 150));

    els.sort.addEventListener("change", function () {
      state.sort = els.sort.value;
      render();
    });

    els.tabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-history-filter]");
      if (!button) return;
      state.filter = button.getAttribute("data-history-filter");
      render();
    });

    var exportBtn = document.getElementById("exportHistory");
    if (exportBtn) exportBtn.addEventListener("click", exportHistory);
    var resetBtn = document.getElementById("resetHistoryFilters");
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    document.getElementById("content").addEventListener("click", function (event) {
      if (event.target.closest("[data-reset-history]")) resetFilters();
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages["loan-history"] = {
    init: function () {
      cacheEls();
      if (!els.body) return;
      if (!LMS.Permissions.isLibrarian()) {
        LMS.Navigation.renderRestricted();
        return;
      }
      bind();
      render();
    }
  };
})(window.LMS = window.LMS || {});
