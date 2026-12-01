/* ==========================================================================
   loans.js — circulation domain logic (checkout, returns, overdue maths)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var Store = LMS.Store;

  function getBook(id) {
    return Store.getBooks().filter(function (book) { return book.id === id; })[0] || null;
  }

  function getStudent(id) {
    return Store.getStudents().filter(function (student) { return student.id === id; })[0] || null;
  }

  function isActive(loan) {
    return !!loan && loan.status === "active" && !loan.returnDate;
  }

  function isOverdue(loan, referenceDate) {
    if (!isActive(loan)) return false;
    return loan.dueDate < (referenceDate || Util.todayISO());
  }

  function daysOverdue(loan) {
    if (!isOverdue(loan)) return 0;
    return Math.max(0, Util.diffDays(loan.dueDate, Util.todayISO()));
  }

  function daysUntilDue(loan) {
    return Util.diffDays(Util.todayISO(), loan.dueDate);
  }

  /** active | due-soon | overdue | returned | returned-late */
  function statusOf(loan) {
    if (!loan) return "unknown";
    if (!isActive(loan)) {
      if (loan.returnDate && loan.returnDate > loan.dueDate) return "returned-late";
      return "returned";
    }
    if (isOverdue(loan)) return "overdue";
    var settings = Store.getSettings();
    var threshold = Number(settings.dueSoonDays || 3);
    if (daysUntilDue(loan) <= threshold) return "due-soon";
    return "active";
  }

  function enrich(loan) {
    var book = getBook(loan.bookId);
    var student = getStudent(loan.studentId);
    return Object.assign({}, loan, {
      book: book,
      student: student,
      bookTitle: book ? book.title : "Unknown book",
      bookAuthor: book ? book.author : "",
      studentName: student ? student.name : "Unknown student",
      studentCode: student ? student.studentId : "—",
      computedStatus: statusOf(loan),
      daysOverdue: daysOverdue(loan),
      daysUntilDue: daysUntilDue(loan)
    });
  }

  var Loans = {
    isActive: isActive,
    isOverdue: isOverdue,
    daysOverdue: daysOverdue,
    statusOf: statusOf,
    enrich: enrich,

    all: function () {
      return Store.getLoans().slice();
    },

    get: function (id) {
      return Store.getLoans().filter(function (loan) { return loan.id === id; })[0] || null;
    },

    active: function () {
      return Store.getLoans().filter(isActive);
    },

    history: function () {
      return Store.getLoans().filter(function (loan) { return !isActive(loan); });
    },

    /** Enriched + sorted (newest checkout first). */
    list: function (filterFn) {
      var list = this.all().map(enrich);
      if (typeof filterFn === "function") list = list.filter(filterFn);
      return list.sort(function (a, b) {
        return (b.checkoutDate + b.id).localeCompare(a.checkoutDate + a.id);
      });
    },

    checkout: function (input) {
      LMS.Permissions.require("loan:checkout");

      var studentId = input && input.studentId;
      var bookId = input && input.bookId;

      if (!studentId) throw new LMS.ValidationError("Select a student before checking out.");
      var student = getStudent(studentId);
      if (!student) throw new LMS.ValidationError("That student record could not be found.");

      if (!bookId) throw new LMS.ValidationError("Select a book before checking out.");
      var book = getBook(bookId);
      if (!book) throw new LMS.ValidationError("That book could not be found.");
      if (book.archived) throw new LMS.ValidationError("Archived books cannot be checked out.");
      if (!(Number(book.availableCopies) > 0)) {
        throw new LMS.ValidationError("No copies of \u201c" + book.title + "\u201d are currently available.");
      }

      var settings = Store.getSettings();
      var limit = Number(settings.maxLoansPerStudent) || 4;
      var activeLoans = this.active();
      var activeCount = activeLoans.filter(function (loan) {
        return loan.studentId === studentId;
      }).length;
      if (activeCount >= limit) {
        throw new LMS.ValidationError(
          student.name + " has reached the borrowing limit of " + limit + " active loans. " +
          "Return a book before checking out another."
        );
      }

      var alreadyBorrowed = activeLoans.some(function (loan) {
        return loan.studentId === studentId && loan.bookId === bookId;
      });
      if (alreadyBorrowed) {
        throw new LMS.ValidationError(student.name + " already has a copy of this title on loan.");
      }

      var checkoutDate = Util.todayISO();
      var dueDate = Util.addDays(checkoutDate, Number(settings.loanPeriodDays) || 21);
      var loans = Store.getLoans();

      var loan = {
        id: Util.nextSequence(loans, "LN-", 4),
        bookId: book.id,
        studentId: student.id,
        checkoutDate: checkoutDate,
        dueDate: dueDate,
        returnDate: null,
        status: "active",
        issuedBy: (LMS.Permissions.getUser() || {}).name || "Librarian"
      };

      // Inventory decrement, then persistence. Never below zero.
      var books = Store.getBooks();
      var bookIndex = books.findIndex(function (item) { return item.id === book.id; });
      if (bookIndex === -1) throw new LMS.ValidationError("That book record no longer exists.");
      books[bookIndex].availableCopies = Math.max(0, (Number(books[bookIndex].availableCopies) || 0) - 1);

      loans.push(loan);
      Store.setBooks(books);
      Store.setLoans(loans);

      return enrich(loan);
    },

    returnBook: function (loanId) {
      LMS.Permissions.require("loan:return");

      var loans = Store.getLoans();
      var index = loans.findIndex(function (loan) { return loan.id === loanId; });
      if (index === -1) throw new LMS.ValidationError("That loan record no longer exists.");

      var loan = loans[index];
      if (!isActive(loan)) {
        throw new LMS.ValidationError("This loan has already been returned. Duplicate returns are not allowed.");
      }

      var books = Store.getBooks();
      var bookIndex = books.findIndex(function (book) { return book.id === loan.bookId; });
      if (bookIndex !== -1) {
        var book = books[bookIndex];
        book.availableCopies = Math.min(
          Number(book.totalCopies) || 0,
          Number(book.availableCopies || 0) + 1
        );
        Store.setBooks(books);
      }

      loans[index] = Object.assign({}, loan, {
        returnDate: Util.todayISO(),
        status: "returned"
      });
      Store.setLoans(loans);

      return enrich(loans[index]);
    },

    stats: function () {
      var active = this.active();
      var history = this.history();
      return {
        total: active.length + history.length,
        active: active.length,
        overdue: active.filter(function (loan) { return isOverdue(loan); }).length,
        dueSoon: active.filter(function (loan) { return statusOf(loan) === "due-soon"; }).length,
        returned: history.length,
        returnedLate: history.filter(function (loan) {
          return loan.returnDate && loan.returnDate > loan.dueDate;
        }).length,
        returnRate: (active.length + history.length) === 0
          ? 0
          : Math.round((history.length / (active.length + history.length)) * 100)
      };
    },

    /** Timeline of checkout / return events, newest first. */
    recentActivity: function (limit) {
      var events = [];
      var loans = Store.getLoans();

      loans.forEach(function (loan) {
        var book = getBook(loan.bookId);
        var student = getStudent(loan.studentId);

        events.push({
          id: loan.id + "-out",
          loanId: loan.id,
          type: "checkout",
          date: loan.checkoutDate,
          studentName: student ? student.name : "Unknown student",
          studentCode: student ? student.studentId : "—",
          bookTitle: book ? book.title : "Unknown book",
          status: statusOf(loan)
        });

        if (!isActive(loan) && loan.returnDate) {
          events.push({
            id: loan.id + "-in",
            loanId: loan.id,
            type: "return",
            date: loan.returnDate,
            studentName: student ? student.name : "Unknown student",
            studentCode: student ? student.studentId : "—",
            bookTitle: book ? book.title : "Unknown book",
            status: loan.returnDate > loan.dueDate ? "returned-late" : "returned"
          });
        }
      });

      return events.sort(function (a, b) {
        return (b.date + b.id).localeCompare(a.date + a.id);
      }).slice(0, limit || 6);
    }
  };

  LMS.Loans = Loans;
})(window.LMS = window.LMS || {});
