/* ==========================================================================
   active-loans.js — circulation desk: open loans, overdue tracking, returns
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var state = { term: "", filter: "all", sort: "due-asc" };
  var bound = false;
  var els = {};

  function cacheEls() {
    els.body = document.getElementById("activeLoanBody");
    els.count = document.getElementById("activeLoanCount");
    els.empty = document.getElementById("activeLoanEmpty");
    els.search = document.getElementById("activeLoanSearch");
    els.sort = document.getElementById("activeLoanSort");
    els.tabs = document.getElementById("loanStatusTabs");
  }

  function activeLoans() {
    return LMS.Loans.list(function (loan) { return LMS.Loans.isActive(loan); });
  }

  function getResults() {
    var list = activeLoans().filter(function (loan) {
      if (state.filter !== "all" && loan.computedStatus !== state.filter) return false;
      return LMS.Filters.match(loan, state.term, [
        "id", "studentName", "studentCode", "bookTitle", "bookAuthor",
        function (item) { return item.book ? item.book.isbn : ""; }
      ]);
    });

    var accessors = {
      due: function (loan) { return loan.dueDate; },
      checkout: function (loan) { return loan.checkoutDate; },
      student: function (loan) { return loan.studentName; },
      book: function (loan) { return loan.bookTitle; },
      status: function (loan) {
        return { overdue: 0, "due-soon": 1, active: 2 }[loan.computedStatus] || 3;
      }
    };

    var parts = state.sort.split("-");
    var direction = parts.pop();
    return LMS.Filters.sort(list, parts.join("-"), direction, accessors);
  }

  function updateCounts() {
    var list = activeLoans();
    var counts = {
      all: list.length,
      active: list.filter(function (loan) { return loan.computedStatus === "active"; }).length,
      "due-soon": list.filter(function (loan) { return loan.computedStatus === "due-soon"; }).length,
      overdue: list.filter(function (loan) { return loan.computedStatus === "overdue"; }).length
    };

    Object.keys(counts).forEach(function (key) {
      var node = document.getElementById("count-" + key);
      if (node) node.textContent = counts[key];
    });

    els.tabs.querySelectorAll("button").forEach(function (button) {
      var value = button.getAttribute("data-loan-filter");
      button.classList.toggle("active", value === state.filter);
      button.setAttribute("aria-pressed", value === state.filter ? "true" : "false");
    });

    return counts;
  }

  function row(loan) {
    var overdue = loan.computedStatus === "overdue";
    return "<tr>" +
      '<td><span class="code-pill">' + E(loan.id) + "</span></td>" +
      '<td><div class="d-flex align-items-center gap-2">' + UI.avatar(loan.studentName, { size: "sm" }) +
        '<div><div class="cell-strong">' + E(loan.studentName) + "</div>" +
        '<div class="text-tiny text-muted-soft">' + E(loan.studentCode) + "</div></div></div></td>" +
      '<td><div class="cell-book"><span class="mini-cover cover-' + Util.coverTone(loan.book || {}) + '">' +
        E(Util.initials(loan.bookTitle)) + '</span><div class="meta"><div class="title clamp-1">' +
        E(loan.bookTitle) + '</div><div class="sub">' + E(loan.bookAuthor) + "</div></div></div></td>" +
      '<td class="nowrap">' + E(Util.fmtDate(loan.checkoutDate)) + "</td>" +
      '<td class="nowrap"><span class="fw-semibold">' + E(Util.fmtDate(loan.dueDate)) + "</span>" +
        '<div class="text-tiny ' + (overdue ? "text-danger fw-semibold" : "text-muted-soft") + '">' +
        E(UI.dueLabel(loan)) + "</div></td>" +
      "<td>" + UI.statusBadge(loan.computedStatus) + "</td>" +
      '<td><div class="cell-actions">' +
        '<button type="button" class="btn btn-sm btn-success-soft" data-return-loan="' + E(loan.id) + '">' +
          '<i class="bi bi-arrow-return-left"></i>Return book</button>' +
      "</div></td>" +
    "</tr>";
  }

  function render() {
    var results = getResults();
    var counts = updateCounts();

    els.count.innerHTML = "Showing <strong>" + results.length + "</strong> of " + counts.all + " active " +
      Util.pluralize(counts.all, "loan");

    if (!results.length) {
      els.body.innerHTML = "";
      els.empty.classList.remove("d-none");
      var filtered = state.term || state.filter !== "all";
      els.empty.innerHTML = UI.emptyState({
        icon: filtered ? "bi-funnel" : "bi-check2-circle",
        title: filtered ? "No loans match this view" : "No active loans",
        message: filtered
          ? "Try another status filter or search term — all active loans may be hidden."
          : "Every borrowed copy has been returned. New checkouts will appear here.",
        action: filtered
          ? '<button type="button" class="btn btn-brand" data-reset-loans><i class="bi bi-arrow-counterclockwise"></i>Reset filters</button>'
          : '<a href="checkout.html" class="btn btn-brand"><i class="bi bi-bag-check"></i>Check out a book</a>'
      });
      return;
    }

    els.empty.classList.add("d-none");
    els.body.innerHTML = results.map(row).join("");
  }

  function resetFilters() {
    state = { term: "", filter: "all", sort: "due-asc" };
    els.search.value = "";
    els.sort.value = "due-asc";
    render();
  }

  function exportLoans() {
    var list = getResults();
    if (!list.length) {
      LMS.Toast.warning("Nothing to export", "No loans match the current filters.");
      return;
    }
    UI.exportCSV(
      "athenaeum-active-loans-" + Util.todayISO() + ".csv",
      ["Loan ID", "Student", "Student ID", "Book", "ISBN", "Checkout Date", "Due Date", "Status", "Days Overdue"],
      list.map(function (loan) {
        return [loan.id, loan.studentName, loan.studentCode, loan.bookTitle,
          loan.book ? loan.book.isbn : "", loan.checkoutDate, loan.dueDate,
          UI.STATUS_META[loan.computedStatus].label, loan.daysOverdue];
      })
    );
    LMS.Toast.success("Loans exported", list.length + " active " + Util.pluralize(list.length, "loan") + " written to CSV.");
  }

  function handleReturn(loanId) {
    var loan = LMS.Loans.get(loanId);
    if (!loan) {
      LMS.Toast.error("Loan not found", "That loan no longer exists.");
      render();
      return;
    }
    if (!LMS.Loans.isActive(loan)) {
      LMS.Toast.error("Already returned", "This loan has already been closed. Duplicate returns are rejected.");
      render();
      return;
    }

    var enriched = LMS.Loans.enrich(loan);

    LMS.Confirm.ask({
      title: "Return this book?",
      subtitle: "Loan " + loan.id,
      message: "Confirm the physical copy has been received. This closes the loan and restores one available copy.",
      summary: '<div class="confirm-summary">' +
        '<div class="row-line"><span>Book</span><span>' + E(enriched.bookTitle) + "</span></div>" +
        '<div class="row-line"><span>Student</span><span>' + E(enriched.studentName) + " (" + E(enriched.studentCode) + ")</span></div>" +
        '<div class="row-line"><span>Due date</span><span>' + E(Util.fmtDate(loan.dueDate)) + "</span></div>" +
        '<div class="row-line"><span>Return status</span><span>' +
          (enriched.daysOverdue ? '<span style="color:var(--red)">' + enriched.daysOverdue + " days overdue</span>" : "On time") +
        "</span></div>" +
      "</div>",
      confirmText: "Confirm return",
      tone: "teal",
      icon: "bi-arrow-return-left"
    }).then(function (confirmed) {
      if (!confirmed) return;
      try {
        LMS.Loans.returnBook(loanId);
        LMS.Toast.success(
          "Return recorded",
          "\u201c" + enriched.bookTitle + "\u201d returned by " + enriched.studentName + ". One copy added back to stock."
        );
        render();
      } catch (error) {
        LMS.Toast.error("Return blocked", error.message);
        render();
      }
    });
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
      var button = event.target.closest("[data-loan-filter]");
      if (!button) return;
      state.filter = button.getAttribute("data-loan-filter");
      render();
    });

    var exportBtn = document.getElementById("exportActiveLoans");
    if (exportBtn) exportBtn.addEventListener("click", exportLoans);
    var resetBtn = document.getElementById("resetLoanFilters");
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    document.getElementById("content").addEventListener("click", function (event) {
      var returnBtn = event.target.closest("[data-return-loan]");
      if (returnBtn && els.body.contains(returnBtn)) {
        handleReturn(returnBtn.getAttribute("data-return-loan"));
        return;
      }
      if (event.target.closest("[data-reset-loans]")) resetFilters();
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages["active-loans"] = {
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
