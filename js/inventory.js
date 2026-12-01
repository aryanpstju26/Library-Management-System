/* ==========================================================================
   inventory.js — librarian inventory CRUD (add / edit / archive / restore)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var state = { term: "", category: "all", status: "all", archived: false, sort: "title-asc" };
  var editingId = null;
  var modal = null;
  var bound = false;

  var els = {};

  function cacheEls() {
    els.body = document.getElementById("inventoryBody");
    els.count = document.getElementById("inventoryCount");
    els.empty = document.getElementById("inventoryEmpty");
    els.search = document.getElementById("inventorySearch");
    els.category = document.getElementById("inventoryCategory");
    els.status = document.getElementById("inventoryStatus");
    els.sort = document.getElementById("inventorySort");
    els.archived = document.getElementById("showArchived");
    els.form = document.getElementById("bookForm");
    els.modalEl = document.getElementById("bookModal");
    els.modalTitle = document.getElementById("bookModalTitle");
    els.modalSub = document.getElementById("bookModalSub");
    els.submit = document.getElementById("bookSubmit");
    els.availHint = document.getElementById("availableHint");
    els.totalHint = document.getElementById("totalHint");
  }

  function populateCategories(selected) {
    var categories = LMS.Books.categories(true);
    LMS.SampleData.categories.forEach(function (category) {
      if (categories.indexOf(category) === -1) categories.push(category);
    });
    categories.sort();

    els.form.bookCategory.innerHTML = '<option value="">Select a category…</option>' +
      categories.map(function (category) {
        return '<option value="' + E(category) + '">' + E(category) + "</option>";
      }).join("");
    if (selected) els.form.bookCategory.value = selected;
  }

  function statusMatch(book) {
    var key = LMS.Books.availabilityState(book).key;
    if (state.status === "all") return true;
    return key === state.status;
  }

  function results() {
    var books = LMS.Books.all({ includeArchived: state.archived });
    var filtered = books.filter(function (book) {
      if (state.category !== "all" && book.category !== state.category) return false;
      if (!statusMatch(book)) return false;
      return LMS.Filters.match(book, state.term, ["title", "author", "isbn", "category"]);
    });

    var accessors = {
      title: function (book) { return book.title; },
      author: function (book) { return book.author; },
      total: function (book) { return book.totalCopies; },
      available: function (book) { return book.availableCopies; },
      added: function (book) { return book.addedAt; },
      category: function (book) { return book.category; }
    };
    var parts = state.sort.split("-");
    var direction = parts.pop();
    return LMS.Filters.sort(filtered, parts.join("-"), direction, accessors);
  }

  function row(book) {
    var onLoan = LMS.Books.activeLoanCount(book.id);
    var archived = !!book.archived;
    return '<tr class="' + (archived ? "row-archived" : "") + '">' +
      '<td><div class="cell-book"><span class="mini-cover cover-' + Util.coverTone(book) + '">' +
        E(Util.initials(book.title)) + '</span><div class="meta"><div class="title">' + E(book.title) +
        '</div><div class="sub">' + E(book.author) + "</div></div></div></td>" +
      '<td class="tabular nowrap">' + E(book.isbn) + "</td>" +
      '<td><span class="badge-soft info">' + E(book.category) + "</span></td>" +
      '<td class="tabular">' + book.totalCopies + "</td>" +
      '<td class="tabular">' + book.availableCopies + "</td>" +
      '<td class="tabular">' + onLoan + "</td>" +
      "<td>" + UI.availabilityBadge(book) + "</td>" +
      '<td><div class="cell-actions">' +
        '<button type="button" class="btn btn-icon btn-ghost" data-edit="' + E(book.id) + '" title="Edit ' + E(book.title) + '" aria-label="Edit ' + E(book.title) + '"><i class="bi bi-pencil-square"></i></button>' +
        (archived
          ? '<button type="button" class="btn btn-icon btn-ghost" data-restore="' + E(book.id) + '" title="Restore book" aria-label="Restore ' + E(book.title) + '"><i class="bi bi-arrow-counterclockwise"></i></button>'
          : '<button type="button" class="btn btn-icon btn-ghost" data-archive="' + E(book.id) + '" title="Archive book" aria-label="Archive ' + E(book.title) + '"><i class="bi bi-archive"></i></button>') +
      "</div></td>" +
    "</tr>";
  }

  function render() {
    var list = results();
    els.count.innerHTML = "Showing <strong>" + list.length + "</strong> of " +
      LMS.Books.all({ includeArchived: state.archived }).length + " records";

    if (!list.length) {
      els.body.innerHTML = "";
      els.empty.classList.remove("d-none");
      var filtered = state.term || state.category !== "all" || state.status !== "all";
      els.empty.innerHTML = UI.emptyState({
        icon: "bi-box-seam",
        title: filtered ? "No inventory records match" : "No books in inventory",
        message: filtered
          ? "Adjust the search or filters, or reset them to view the full inventory."
          : "Add your first title to start building the collection.",
        action: filtered
          ? '<button type="button" class="btn btn-brand" data-reset-inventory><i class="bi bi-arrow-counterclockwise"></i>Reset filters</button>'
          : '<button type="button" class="btn btn-brand" data-open-add><i class="bi bi-plus-lg"></i>Add a book</button>'
      });
      return;
    }

    els.empty.classList.add("d-none");
    els.body.innerHTML = list.map(row).join("");
  }

  function clearErrors() {
    els.form.querySelectorAll(".is-invalid").forEach(function (input) { input.classList.remove("is-invalid"); });
    els.form.querySelectorAll(".field-error").forEach(function (error) { error.classList.remove("show"); error.textContent = ""; });
  }

  function showErrors(errors) {
    clearErrors();
    var firstField = null;
    Object.keys(errors).forEach(function (field) {
      var input = els.form.querySelector('[name="' + field + '"]');
      var error = document.getElementById("err-" + field);
      if (input) {
        input.classList.add("is-invalid");
        if (!firstField) firstField = input;
      }
      if (error) {
        error.textContent = errors[field];
        error.classList.add("show");
      }
    });
    if (firstField) firstField.focus();
  }

  function setFormCopy(mode) {
    if (mode === "edit") {
      els.modalTitle.textContent = "Edit book";
      els.modalSub.textContent = "Update metadata or copy counts. Inventory limits are enforced.";
      els.submit.innerHTML = '<i class="bi bi-check2"></i>Save changes';
    } else {
      els.modalTitle.textContent = "Add a new book";
      els.modalSub.textContent = "Create a catalogue record and set the initial stock.";
      els.submit.innerHTML = '<i class="bi bi-plus-lg"></i>Add book';
    }
  }

  function openModal(bookId) {
    editingId = bookId || null;
    clearErrors();
    els.form.reset();
    populateCategories();
    setFormCopy(editingId ? "edit" : "add");

    if (editingId) {
      var book = LMS.Books.get(editingId);
      if (!book) {
        LMS.Toast.error("Book not found", "That record no longer exists.");
        return;
      }
      var onLoan = LMS.Books.activeLoanCount(book.id);
      els.form.bookId.value = book.id;
      els.form.bookTitle.value = book.title;
      els.form.bookAuthor.value = book.author;
      els.form.bookIsbn.value = book.isbn;
      els.form.bookCategory.value = book.category;
      els.form.bookTotal.value = book.totalCopies;
      els.form.bookAvailable.value = book.availableCopies;
      els.totalHint.textContent = onLoan
        ? onLoan + " " + Util.pluralize(onLoan, "copy", "copies") + " on loan — total cannot drop below this."
        : "No copies are currently on loan for this title.";
      els.availHint.textContent = "Maximum " + Math.max(0, book.totalCopies - onLoan) + " available (total minus copies on loan).";
    } else {
      els.form.bookId.value = "";
      els.form.bookTotal.value = 1;
      els.form.bookAvailable.value = 1;
      els.totalHint.textContent = "Total physical copies owned by the library.";
      els.availHint.textContent = "Copies ready to borrow right now.";
    }

    modal = window.bootstrap ? window.bootstrap.Modal.getOrCreateInstance(els.modalEl) : null;
    if (modal) modal.show();
    setTimeout(function () { els.form.bookTitle.focus(); }, 350);
  }

  function saveBook() {
    var payload = {
      title: els.form.bookTitle.value,
      author: els.form.bookAuthor.value,
      isbn: els.form.bookIsbn.value,
      category: els.form.bookCategory.value,
      totalCopies: els.form.bookTotal.value,
      availableCopies: els.form.bookAvailable.value
    };

    var books = LMS.Store.getBooks();
    var onLoan = editingId ? LMS.Books.activeLoanCount(editingId) : 0;
    var check = LMS.Validation.validateBook(payload, {
      books: books,
      currentId: editingId,
      onLoanCount: onLoan
    });

    if (!check.valid) {
      showErrors(check.errors);
      LMS.Toast.warning("Check the form", "Please correct the highlighted fields before saving.");
      return;
    }

    try {
      if (editingId) {
        var updated = LMS.Books.update(editingId, payload);
        LMS.Toast.success("Book updated", "\u201c" + updated.title + "\u201d now has " + updated.availableCopies + " of " + updated.totalCopies + " copies available.");
      } else {
        var created = LMS.Books.create(payload);
        LMS.Toast.success("Book added", "\u201c" + created.title + "\u201d joined the catalogue with " + created.totalCopies + " " + Util.pluralize(created.totalCopies, "copy", "copies") + ".");
      }
      if (modal) modal.hide();
      render();
    } catch (error) {
      if (error.field) {
        var errors = {};
        errors[error.field] = error.message;
        showErrors(errors);
      }
      LMS.Toast.error("Could not save book", error.message);
    }
  }

  function archiveBook(bookId) {
    var book = LMS.Books.get(bookId);
    if (!book) return;
    var onLoan = LMS.Books.activeLoanCount(book.id);

    if (onLoan > 0) {
      LMS.Toast.error(
        "Archive blocked",
        "\u201c" + book.title + "\u201d has " + onLoan + " " + Util.pluralize(onLoan, "copy", "copies") +
        " on loan. Process those returns first."
      );
      return;
    }

    LMS.Confirm.ask({
      title: "Archive this book?",
      subtitle: book.title,
      message: "Archived books disappear from the catalogue and cannot be checked out. Existing loan history is preserved.",
      summary: '<div class="confirm-summary">' +
        '<div class="row-line"><span>ISBN</span><span>' + E(book.isbn) + "</span></div>" +
        '<div class="row-line"><span>Copies</span><span>' + book.availableCopies + " of " + book.totalCopies + " available</span></div>" +
        '<div class="row-line"><span>Active loans</span><span>None</span></div>' +
      "</div>",
      confirmText: "Archive book",
      tone: "coral",
      icon: "bi-archive"
    }).then(function (confirmed) {
      if (!confirmed) return;
      try {
        LMS.Books.archive(book.id);
        LMS.Toast.success("Book archived", "\u201c" + book.title + "\u201d was removed from the active catalogue.");
        render();
      } catch (error) {
        LMS.Toast.error("Archive blocked", error.message);
      }
    });
  }

  function restoreBook(bookId) {
    var book = LMS.Books.get(bookId);
    if (!book) return;
    try {
      LMS.Books.restore(book.id);
      LMS.Toast.success("Book restored", "\u201c" + book.title + "\u201d is back in the active catalogue.");
      render();
    } catch (error) {
      LMS.Toast.error("Restore failed", error.message);
    }
  }

  function exportInventory() {
    var list = results();
    if (!list.length) {
      LMS.Toast.warning("Nothing to export", "No inventory rows match the current filters.");
      return;
    }
    UI.exportCSV(
      "athenaeum-inventory-" + Util.todayISO() + ".csv",
      ["Title", "Author", "ISBN", "Category", "Total Copies", "Available Copies", "On Loan", "Status", "Added"],
      list.map(function (book) {
        return [book.title, book.author, book.isbn, book.category, book.totalCopies, book.availableCopies,
          LMS.Books.activeLoanCount(book.id), LMS.Books.availabilityState(book).label, book.addedAt];
      })
    );
    LMS.Toast.success("Inventory exported", list.length + " records written to CSV.");
  }

  function resetFilters() {
    state = { term: "", category: "all", status: "all", archived: false, sort: "title-asc" };
    els.search.value = "";
    els.category.value = "all";
    els.status.value = "all";
    els.sort.value = "title-asc";
    els.archived.checked = false;
    render();
  }

  function bind() {
    if (bound) return;
    bound = true;

    els.search.addEventListener("input", Util.debounce(function () {
      state.term = els.search.value;
      render();
    }, 160));
    els.category.addEventListener("change", function () {
      state.category = els.category.value;
      render();
    });
    els.status.addEventListener("change", function () {
      state.status = els.status.value;
      render();
    });
    els.sort.addEventListener("change", function () {
      state.sort = els.sort.value;
      render();
    });
    els.archived.addEventListener("change", function () {
      state.archived = els.archived.checked;
      render();
    });

    els.form.addEventListener("submit", function (event) {
      event.preventDefault();
      saveBook();
    });

    els.form.bookTotal.addEventListener("input", function () {
      var total = Number(els.form.bookTotal.value);
      var available = els.form.bookAvailable.value;
      if (available === "" || Number(available) > total) els.form.bookAvailable.value = total;
      var onLoan = editingId ? LMS.Books.activeLoanCount(editingId) : 0;
      els.availHint.textContent = isFinite(total)
        ? "Maximum " + Math.max(0, total - onLoan) + " available (total minus copies on loan)."
        : "Copies ready to borrow right now.";
    });

    els.modalEl.addEventListener("hidden.bs.modal", function () {
      clearErrors();
      editingId = null;
    });

    var addBtn = document.getElementById("addBookBtn");
    if (addBtn) addBtn.addEventListener("click", function () { openModal(null); });
    var addBtnTop = document.getElementById("addBookBtnTop");
    if (addBtnTop) addBtnTop.addEventListener("click", function () { openModal(null); });
    var exportBtn = document.getElementById("exportInventory");
    if (exportBtn) exportBtn.addEventListener("click", exportInventory);
    var resetBtn = document.getElementById("resetInventoryFilters");
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    document.getElementById("content").addEventListener("click", function (event) {
      var edit = event.target.closest("[data-edit]");
      if (edit) {
        openModal(edit.getAttribute("data-edit"));
        return;
      }
      var archive = event.target.closest("[data-archive]");
      if (archive) {
        archiveBook(archive.getAttribute("data-archive"));
        return;
      }
      var restore = event.target.closest("[data-restore]");
      if (restore) {
        restoreBook(restore.getAttribute("data-restore"));
        return;
      }
      if (event.target.closest("[data-open-add]")) openModal(null);
      if (event.target.closest("[data-reset-inventory]")) resetFilters();
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages.inventory = {
    init: function () {
      cacheEls();
      if (!els.form || !els.body) return;
      if (!LMS.Permissions.isLibrarian()) {
        LMS.Navigation.renderRestricted();
        return;
      }
      populateCategories();
      bind();
      render();

      var editId = UI.queryParam("edit");
      if (editId) {
        openModal(editId);
      } else if (window.location.hash === "#add-book") {
        openModal(null);
      }
    }
  };
})(window.LMS = window.LMS || {});
