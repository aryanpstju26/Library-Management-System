/* ==========================================================================
   checkout.js — issue a new loan (student + book selection, due-date preview)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var selectedStudentId = "";
  var selectedBookId = "";
  var studentTerm = "";
  var bookTerm = "";
  var bound = false;

  var els = {};

  function cacheEls() {
    els.studentSearch = document.getElementById("checkoutStudentSearch");
    els.studentList = document.getElementById("checkoutStudentList");
    els.bookSearch = document.getElementById("checkoutBookSearch");
    els.bookList = document.getElementById("checkoutBookList");
    els.side = document.getElementById("checkoutSide");
    els.resultCount = document.getElementById("checkoutBookCount");
  }

  function selectedStudent() {
    return selectedStudentId ? LMS.Students.get(selectedStudentId) : null;
  }

  function selectedBook() {
    return selectedBookId ? LMS.Books.get(selectedBookId) : null;
  }

  function renderStudents() {
    var list = LMS.Students.search(studentTerm);
    if (!list.length) {
      els.studentList.innerHTML = UI.emptyState({
        compact: true, icon: "bi-people", title: "No students found",
        message: "Try a different name, student ID or email."
      });
      return;
    }

    els.studentList.innerHTML = list.map(function (student) {
      var atLimit = student.activeCount >= student.limit;
      return '<button type="button" class="picker-item ' + (student.id === selectedStudentId ? "selected" : "") +
        '" data-select-student="' + E(student.id) + '">' +
        UI.avatar(student.name, { size: "sm" }) +
        '<span class="pi-body"><span class="pi-title">' + E(student.name) + "</span>" +
          '<span class="pi-sub">' + E(student.studentId) + " · " + E(student.course) + "</span></span>" +
        '<span class="pi-side"><span class="badge-soft ' + (atLimit ? "unavailable" : "neutral") + '">' +
          student.activeCount + "/" + student.limit + "</span></span>" +
      "</button>";
    }).join("");
  }

  function renderBooks() {
    var books = LMS.Books.all();
    var list = books.filter(function (book) {
      return LMS.Filters.match(book, bookTerm, ["title", "author", "isbn"]);
    });

    if (els.resultCount) {
      els.resultCount.textContent = list.length + " of " + books.length + " titles";
    }

    if (!list.length) {
      els.bookList.innerHTML = UI.emptyState({
        compact: true, icon: "bi-book", title: "No books match",
        message: "Search by title, author or ISBN, or clear the search."
      });
      return;
    }

    els.bookList.innerHTML = list.map(function (book) {
      var unavailable = Number(book.availableCopies) <= 0;
      return '<button type="button" class="picker-item ' + (book.id === selectedBookId ? "selected" : "") +
        '" data-select-book="' + E(book.id) + '">' +
        '<span class="mini-cover cover-' + Util.coverTone(book) + '">' + E(Util.initials(book.title)) + "</span>" +
        '<span class="pi-body"><span class="pi-title clamp-1">' + E(book.title) + "</span>" +
          '<span class="pi-sub">' + E(book.author) + " · ISBN " + E(book.isbn) + "</span></span>" +
        '<span class="pi-side"><span class="badge-soft ' + (unavailable ? "unavailable" : "available") + '">' +
          '<i class="bi ' + (unavailable ? "bi-x-circle" : "bi-check-circle") + '"></i>' +
          book.availableCopies + "/" + book.totalCopies + "</span></span>" +
      "</button>";
    }).join("");
  }

  function summaryRow(label, value) {
    return '<div class="row-line"><span>' + E(label) + "</span><span>" + value + "</span></div>";
  }

  function checkoutBlockers() {
    var reasons = [];
    var student = selectedStudent();
    var book = selectedBook();
    var studentRecord = student ? LMS.Students.withStats().filter(function (s) { return s.id === student.id; })[0] : null;

    if (!student) reasons.push("Select a student to continue.");
    if (!book) reasons.push("Select a book to continue.");

    if (student && studentRecord) {
      if (studentRecord.activeCount >= studentRecord.limit) {
        reasons.push(student.name + " already has " + studentRecord.activeCount + " of " + studentRecord.limit + " allowed loans.");
      }
    }

    if (book) {
      if (book.archived) reasons.push("This title is archived and cannot be loaned.");
      else if (Number(book.availableCopies) <= 0) reasons.push("No copies of this book are currently available.");
      if (student && LMS.Loans.active().some(function (loan) {
        return loan.studentId === student.id && loan.bookId === book.id;
      })) {
        reasons.push(student.name + " already has this title on loan.");
      }
    }

    return reasons;
  }

  function renderSummary() {
    var student = selectedStudent();
    var book = selectedBook();
    var settings = LMS.Store.getSettings();
    var loanDays = Number(settings.loanPeriodDays) || 21;
    var today = Util.todayISO();
    var due = Util.addDays(today, loanDays);
    var reasons = checkoutBlockers();
    var canConfirm = !reasons.length && student && book;

    var studentBlock = student
      ? '<div class="d-flex align-items-center gap-2 mb-3">' +
          UI.avatar(student.name, { size: "sm" }) +
          '<div style="min-width:0"><div class="fw-800" style="font-size:12.8px">' + E(student.name) + "</div>" +
          '<div class="text-tiny text-muted-soft">' + E(student.studentId) + " · " + E(student.course) + "</div></div>" +
        "</div>"
      : '<p class="text-tiny text-muted-soft">No student selected yet.</p>';

    var bookBlock = book
      ? '<div class="summary-book">' +
          '<span class="mini-cover cover-' + Util.coverTone(book) + '" style="width:40px;height:52px;flex-basis:40px">' +
            E(Util.initials(book.title)) + "</span>" +
          '<div class="meta"><div class="title">' + E(book.title) + "</div>" +
            '<div class="sub">' + E(book.author) + "</div>" +
            '<div class="sub">ISBN ' + E(book.isbn) + "</div></div>" +
        "</div>"
      : "";

    var dates = (student && book)
      ? '<div class="confirm-summary mb-3">' +
          summaryRow("Checkout date", E(Util.fmtDate(today))) +
          summaryRow("Due date", '<span class="fw-800">' + E(Util.fmtDate(due)) + "</span>") +
          summaryRow("Loan period", loanDays + " days") +
          summaryRow("Copies after checkout", (Number(book.availableCopies) - 1) + " of " + book.totalCopies) +
        "</div>"
      : "";

    var noticeHTML = reasons.length
      ? '<div class="notice ' + (!student || !book ? "info" : "danger") + ' mb-3"><i class="bi ' +
          (!student || !book ? "bi-info-circle" : "bi-exclamation-triangle") + '"></i><div>' +
          reasons.map(function (reason) { return E(reason); }).join("<br>") + "</div></div>"
      : '<div class="notice success mb-3"><i class="bi bi-check2-circle"></i><div>' +
          "Ready to issue. One available copy will be assigned to this student." + "</div></div>";

    els.side.innerHTML =
      '<div class="section-card">' +
        '<div class="section-head"><div><div class="section-title">Checkout summary</div>' +
          '<div class="section-sub">Review before issuing</div></div>' +
          '<div class="spacer"></div><i class="bi bi-receipt" style="color:var(--teal)"></i></div>' +
        '<div class="section-body">' +
          '<div class="form-section-title">Student</div>' + studentBlock +
          (book ? '<div class="form-section-title">Book</div>' + bookBlock : "") +
          dates +
          noticeHTML +
          '<button type="button" class="btn btn-brand w-100 btn-lg" id="confirmCheckout"' + (canConfirm ? "" : " disabled") + ">" +
            '<i class="bi bi-bag-check"></i>Confirm checkout</button>' +
          '<div class="d-flex gap-2 mt-2">' +
            '<button type="button" class="btn btn-outline-soft w-100" id="resetCheckout"' +
              (student || book ? "" : " disabled") + '><i class="bi bi-arrow-counterclockwise"></i>Clear</button>' +
          "</div>" +
          '<p class="text-tiny text-muted-soft mt-3 mb-0">' +
            "The due date is calculated automatically from the library loan period. Available stock is decremented by exactly one copy.</p>" +
        "</div>" +
      "</div>" +
      '<div class="notice info mt-3"><i class="bi bi-shield-check"></i><div>' +
        "<strong>Permission check:</strong> issuing loans is librarian-only. Students cannot complete this action even if they open this page directly." +
      "</div></div>";

    var confirmBtn = document.getElementById("confirmCheckout");
    if (confirmBtn) confirmBtn.addEventListener("click", confirmCheckout);
    var resetBtn = document.getElementById("resetCheckout");
    if (resetBtn) resetBtn.addEventListener("click", resetSelection);
  }

  function renderAll() {
    renderStudents();
    renderBooks();
    renderSummary();
  }

  function resetSelection() {
    selectedStudentId = "";
    selectedBookId = "";
    renderAll();
  }

  function confirmCheckout() {
    var student = selectedStudent();
    var book = selectedBook();
    var reasons = checkoutBlockers();
    if (!student || !book || reasons.length) {
      LMS.Toast.error("Checkout blocked", reasons[0] || "Select a student and a book first.");
      return;
    }

    var settings = LMS.Store.getSettings();
    var due = Util.addDays(Util.todayISO(), Number(settings.loanPeriodDays) || 21);

    LMS.Confirm.ask({
      title: "Confirm this checkout?",
      subtitle: "Loan preview",
      message: "The student is taking one physical copy. Available stock will decrease by one.",
      summary: '<div class="confirm-summary">' +
        '<div class="row-line"><span>Student</span><span>' + E(student.name) + " (" + E(student.studentId) + ")</span></div>" +
        '<div class="row-line"><span>Book</span><span>' + E(book.title) + "</span></div>" +
        '<div class="row-line"><span>ISBN</span><span>' + E(book.isbn) + "</span></div>" +
        '<div class="row-line"><span>Checkout date</span><span>' + E(Util.fmtDate(Util.todayISO())) + "</span></div>" +
        '<div class="row-line"><span>Due date</span><span>' + E(Util.fmtDate(due)) + "</span></div>" +
        '<div class="row-line"><span>Copies remaining</span><span>' + (Number(book.availableCopies) - 1) + " of " + book.totalCopies + "</span></div>" +
      "</div>",
      confirmText: "Issue loan",
      tone: "teal",
      icon: "bi-bag-check"
    }).then(function (confirmed) {
      if (!confirmed) return;
      try {
        var loan = LMS.Loans.checkout({ studentId: student.id, bookId: book.id });
        LMS.Toast.success(
          "Checked out successfully",
          "\u201c" + loan.bookTitle + "\u201d issued to " + loan.studentName + ". Due " + Util.fmtDate(loan.dueDate) + "."
        );
        resetSelection();
      } catch (error) {
        LMS.Toast.error("Checkout failed", error.message);
        renderAll();
      }
    });
  }

  function bind() {
    if (bound) return;
    bound = true;

    els.studentSearch.addEventListener("input", Util.debounce(function () {
      studentTerm = els.studentSearch.value;
      renderStudents();
    }, 140));

    els.bookSearch.addEventListener("input", Util.debounce(function () {
      bookTerm = els.bookSearch.value;
      renderBooks();
    }, 140));

    els.studentList.addEventListener("click", function (event) {
      var button = event.target.closest("[data-select-student]");
      if (!button) return;
      selectedStudentId = button.getAttribute("data-select-student");
      renderAll();
    });

    els.bookList.addEventListener("click", function (event) {
      var button = event.target.closest("[data-select-book]");
      if (!button) return;
      selectedBookId = button.getAttribute("data-select-book");
      renderAll();
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages.checkout = {
    init: function () {
      cacheEls();
      if (!els.side || !els.studentList) return;
      if (!LMS.Permissions.isLibrarian()) {
        LMS.Navigation.renderRestricted();
        return;
      }

      var bookId = UI.queryParam("bookId");
      if (bookId) {
        if (LMS.Books.get(bookId) && !LMS.Books.get(bookId).archived) selectedBookId = bookId;
        else LMS.Toast.warning("Book unavailable", "That title could not be pre-selected. Choose another book below.");
      }

      var studentId = UI.queryParam("studentId");
      if (studentId && LMS.Students.get(studentId)) selectedStudentId = studentId;

      bind();
      renderAll();
    }
  };
})(window.LMS = window.LMS || {});
