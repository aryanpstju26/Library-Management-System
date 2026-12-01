/* ==========================================================================
   books.js — book inventory domain logic
   Every mutation re-checks permissions and validates inventory invariants.
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var Store = LMS.Store;

  function activeLoanCount(bookId) {
    return Store.getLoans().filter(function (loan) {
      return loan.bookId === bookId && loan.status === "active" && !loan.returnDate;
    }).length;
  }

  function findBook(id) {
    return Store.getBooks().filter(function (book) { return book.id === id; })[0] || null;
  }

  function availabilityState(book) {
    if (book.archived) return { key: "archived", label: "Archived", icon: "bi-archive" };
    if (book.availableCopies <= 0) return { key: "unavailable", label: "Unavailable", icon: "bi-x-circle" };
    if (book.availableCopies <= Math.max(1, Math.ceil(book.totalCopies * 0.25))) {
      return { key: "low", label: "Low stock", icon: "bi-exclamation-circle" };
    }
    return { key: "available", label: "Available", icon: "bi-check-circle" };
  }

  var Books = {
    activeLoanCount: activeLoanCount,

    get: function (id) {
      return findBook(id);
    },

    all: function (options) {
      options = options || {};
      var books = Store.getBooks().slice();
      if (!options.includeArchived) {
        books = books.filter(function (book) { return !book.archived; });
      }
      return books;
    },

    categories: function (includeArchived) {
      var seen = {};
      this.all({ includeArchived: includeArchived }).forEach(function (book) {
        if (book.category) seen[book.category] = true;
      });
      return Object.keys(seen).sort();
    },

    availabilityState: availabilityState,

    /** Role-guarded create. Returns the stored book. */
    create: function (payload) {
      LMS.Permissions.require("book:create");

      var books = Store.getBooks();
      var result = LMS.Validation.validateBook(payload, { books: books, onLoanCount: 0 });
      if (!result.valid) {
        var firstField = Object.keys(result.errors)[0];
        throw new LMS.ValidationError(result.errors[firstField], firstField);
      }

      var book = {
        id: Util.nextSequence(books, "BK-", 3),
        title: result.data.title,
        author: result.data.author,
        isbn: result.data.isbn,
        category: result.data.category,
        totalCopies: result.data.totalCopies,
        availableCopies: result.data.availableCopies,
        archived: false,
        addedAt: Util.todayISO()
      };

      books.push(book);
      Store.setBooks(books);
      return book;
    },

    /** Role-guarded update, enforcing copy-count invariants. */
    update: function (id, payload) {
      LMS.Permissions.require("book:edit");

      var books = Store.getBooks();
      var index = books.findIndex(function (book) { return book.id === id; });
      if (index === -1) throw new LMS.ValidationError("That book no longer exists.");

      var onLoan = activeLoanCount(id);
      var result = LMS.Validation.validateBook(payload, {
        books: books,
        currentId: id,
        onLoanCount: onLoan
      });
      if (!result.valid) {
        var firstInvalid = Object.keys(result.errors)[0];
        throw new LMS.ValidationError(result.errors[firstInvalid], firstInvalid);
      }

      var current = books[index];
      books[index] = Object.assign({}, current, result.data, {
        availableCopies: Math.min(result.data.availableCopies, result.data.totalCopies - onLoan)
      });
      Store.setBooks(books);
      return books[index];
    },

    archive: function (id) {
      LMS.Permissions.require("book:archive");
      var books = Store.getBooks();
      var book = books.filter(function (item) { return item.id === id; })[0];
      if (!book) throw new LMS.ValidationError("That book no longer exists.");

      var onLoan = activeLoanCount(id);
      if (onLoan > 0) {
        throw new LMS.ValidationError(
          "\u201c" + book.title + "\u201d still has " + onLoan + " active " +
          Util.pluralize(onLoan, "loan") + ". Archive it once all copies are returned."
        );
      }

      book.archived = true;
      Store.setBooks(books);
      return book;
    },

    restore: function (id) {
      LMS.Permissions.require("book:restore");
      var books = Store.getBooks();
      var book = books.filter(function (item) { return item.id === id; })[0];
      if (!book) throw new LMS.ValidationError("That book no longer exists.");
      book.archived = false;
      Store.setBooks(books);
      return book;
    },

    /**
     * Defensive consistency pass: availability can never be negative, cannot
     * exceed total copies, and cannot count copies that are out on loan.
     */
    reconcile: function () {
      var books = Store.getBooks();
      var loans = Store.getLoans();
      var changed = false;

      books.forEach(function (book) {
        var onLoan = loans.filter(function (loan) {
          return loan.bookId === book.id && loan.status === "active" && !loan.returnDate;
        }).length;
        var maxAvailable = Math.max(0, Number(book.totalCopies || 0) - onLoan);
        var available = Number(book.availableCopies);
        if (!isFinite(available) || available < 0 || available > maxAvailable || Math.floor(available) !== available) {
          book.availableCopies = maxAvailable;
          changed = true;
        }
      });

      if (changed) Store.setBooks(books);
      return changed;
    },

    stats: function () {
      var books = this.all();
      var totalCopies = 0;
      var availableCopies = 0;
      var unavailable = 0;

      books.forEach(function (book) {
        totalCopies += Number(book.totalCopies) || 0;
        availableCopies += Number(book.availableCopies) || 0;
        if (book.availableCopies <= 0) unavailable += 1;
      });

      return {
        titles: books.length,
        totalCopies: totalCopies,
        availableCopies: availableCopies,
        onLoan: Math.max(0, totalCopies - availableCopies),
        unavailableTitles: unavailable
      };
    },

    byCategory: function () {
      var map = {};
      this.all().forEach(function (book) {
        if (!map[book.category]) map[book.category] = { category: book.category, titles: 0, copies: 0, available: 0 };
        map[book.category].titles += 1;
        map[book.category].copies += Number(book.totalCopies) || 0;
        map[book.category].available += Number(book.availableCopies) || 0;
      });
      return Object.keys(map).map(function (key) { return map[key]; })
        .sort(function (a, b) { return b.titles - a.titles || a.category.localeCompare(b.category); });
    }
  };

  LMS.Books = Books;
})(window.LMS = window.LMS || {});
