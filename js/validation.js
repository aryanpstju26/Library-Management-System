/* ==========================================================================
   validation.js — input validation & error types
   ========================================================================== */
(function (LMS) {
  "use strict";

  class ValidationError extends Error {
    constructor(message, field) {
      super(message);
      this.name = "ValidationError";
      this.field = field || null;
    }
  }

  function normalizeISBN(value) {
    return String(value || "").replace(/[\s-]/g, "").toUpperCase();
  }

  /** ISBN-10 or ISBN-13 structural validation (978/979 prefix for 13-digit). */
  function isValidISBN(value) {
    var isbn = normalizeISBN(value);
    if (/^\d{9}[\dX]$/.test(isbn)) return true;
    if (/^97[89]\d{10}$/.test(isbn)) return true;
    return false;
  }

  function isbnMessage(value) {
    var isbn = normalizeISBN(value);
    if (!isbn) return "ISBN is required.";
    if (!/^[\dX]+$/.test(isbn)) return "ISBN may only contain digits (and a trailing X for ISBN-10).";
    if (isbn.length === 13 && !/^97[89]/.test(isbn)) return "An ISBN-13 must start with 978 or 979.";
    if (isbn.length === 10) return "ISBN-10 must have 9 digits followed by a digit or X.";
    if (isbn.length === 13) return "ISBN-13 must contain exactly 13 digits.";
    return "Enter a valid ISBN-10 or ISBN-13 (10 or 13 digits).";
  }

  function toCount(value) {
    if (value === "" || value === null || value === undefined) return NaN;
    var number = Number(value);
    if (!isFinite(number)) return NaN;
    return number;
  }

  function trimText(value) {
    return String(value === undefined || value === null ? "" : value).replace(/\s+/g, " ").trim();
  }

  /**
   * Validate a create/edit book payload.
   * options: { books, currentId, onLoanCount }
   * Returns { valid, errors: {field: message}, data }
   */
  function validateBook(input, options) {
    options = options || {};
    var books = options.books || [];
    var currentId = options.currentId || null;
    var onLoanCount = Number(options.onLoanCount || 0);
    var errors = {};

    var title = trimText(input.title);
    var author = trimText(input.author);
    var category = trimText(input.category);
    var isbn = normalizeISBN(input.isbn);
    var totalRaw = input.totalCopies;
    var availableRaw = input.availableCopies;

    if (!title) errors.title = "Book title is required.";
    else if (title.length < 2) errors.title = "Title must be at least 2 characters.";
    else if (title.length > 140) errors.title = "Title must be 140 characters or fewer.";

    if (!author) errors.author = "Author is required.";
    else if (author.length < 2) errors.author = "Author must be at least 2 characters.";
    else if (author.length > 80) errors.author = "Author must be 80 characters or fewer.";

    if (!category) errors.category = "Choose a category.";

    if (!isbn) {
      errors.isbn = "ISBN is required.";
    } else if (!isValidISBN(isbn)) {
      errors.isbn = isbnMessage(isbn);
    } else {
      var duplicate = books.some(function (book) {
        return book.id !== currentId && normalizeISBN(book.isbn) === isbn;
      });
      if (duplicate) errors.isbn = "Another book already uses this ISBN.";
    }

    var total = toCount(totalRaw);
    if (isNaN(total) || total < 0 || Math.floor(total) !== total) {
      errors.totalCopies = "Total copies must be a whole number of 0 or more.";
    } else if (total > 999) {
      errors.totalCopies = "Total copies cannot exceed 999.";
    } else if (total < onLoanCount) {
      errors.totalCopies = "Total copies cannot be lower than the " + onLoanCount + " copies currently on loan.";
    }

    var available = toCount(availableRaw);
    if (isNaN(available) || available < 0 || Math.floor(available) !== available) {
      errors.availableCopies = "Available copies must be a whole number of 0 or more.";
    } else if (!errors.totalCopies && available > total) {
      errors.availableCopies = "Available copies cannot exceed total copies.";
    } else if (available > Math.max(0, total - onLoanCount)) {
      errors.availableCopies = "Available copies cannot exceed " + Math.max(0, total - onLoanCount) +
        " (total minus copies on loan).";
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      data: {
        title: title,
        author: author,
        category: category,
        isbn: isbn,
        totalCopies: isNaN(total) ? 0 : total,
        availableCopies: isNaN(available) ? 0 : available
      }
    };
  }

  function validateSettings(input) {
    var errors = {};
    var name = trimText(input.libraryName);
    var loanPeriod = toCount(input.loanPeriodDays);
    var maxLoans = toCount(input.maxLoansPerStudent);

    if (!name) errors.libraryName = "Library name is required.";
    else if (name.length > 60) errors.libraryName = "Keep the name under 60 characters.";

    if (isNaN(loanPeriod) || loanPeriod < 1 || loanPeriod > 90 || Math.floor(loanPeriod) !== loanPeriod) {
      errors.loanPeriodDays = "Loan period must be a whole number between 1 and 90 days.";
    }

    if (isNaN(maxLoans) || maxLoans < 1 || maxLoans > 20 || Math.floor(maxLoans) !== maxLoans) {
      errors.maxLoansPerStudent = "Loan limit must be a whole number between 1 and 20.";
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      data: {
        libraryName: name,
        loanPeriodDays: isNaN(loanPeriod) ? 21 : loanPeriod,
        maxLoansPerStudent: isNaN(maxLoans) ? 4 : maxLoans
      }
    };
  }

  LMS.ValidationError = ValidationError;
  LMS.Validation = {
    trimText: trimText,
    validateBook: validateBook,
    validateSettings: validateSettings
  };
})(window.LMS = window.LMS || {});
