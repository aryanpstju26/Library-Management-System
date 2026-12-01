/* ==========================================================================
   catalogue.js — searchable public catalogue (grid + table views)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var state = {
    term: "",
    category: "all",
    availability: "all",
    sort: "title-asc",
    view: "grid"
  };

  var grid, tableBody, countEl, searchEl, categoryEl, availabilityEl, sortEl, emptyEl, tableWrap, gridWrap;
  var bound = false;

  function matchesAvailability(book) {
    if (state.availability === "all") return true;
    var key = LMS.Books.availabilityState(book).key;
    if (state.availability === "available") return key !== "unavailable";
    return key === state.availability;
  }

  function getResults() {
    var books = LMS.Books.all();
    var list = books.filter(function (book) {
      if (state.category !== "all" && book.category !== state.category) return false;
      if (!matchesAvailability(book)) return false;
      return LMS.Filters.match(book, state.term, ["title", "author", "isbn", "category"]);
    });

    var accessors = {
      title: function (book) { return book.title; },
      author: function (book) { return book.author; },
      availability: function (book) { return book.availableCopies; },
      total: function (book) { return book.totalCopies; },
      added: function (book) { return book.addedAt; },
      category: function (book) { return book.category; }
    };

    var parts = state.sort.split("-");
    var direction = parts.pop();
    var key = parts.join("-");

    return LMS.Filters.sort(list, key, direction, accessors);
  }

  function actionButtons(book, compact) {
    var isLibrarian = LMS.Permissions.isLibrarian();
    var canIssue = isLibrarian && book.availableCopies > 0 && !book.archived;
    if (compact) {
      return '<div class="cell-actions">' +
        '<button type="button" class="btn btn-icon btn-ghost" data-details="' + E(book.id) + '" aria-label="View ' + E(book.title) + '" title="View details"><i class="bi bi-eye"></i></button>' +
        (canIssue ? '<a class="btn btn-icon btn-soft" href="checkout.html?bookId=' + encodeURIComponent(book.id) + '" aria-label="Check out ' + E(book.title) + '" title="Check out"><i class="bi bi-bag-check"></i></a>' : "") +
        (isLibrarian ? '<a class="btn btn-icon btn-ghost" href="inventory.html?edit=' + encodeURIComponent(book.id) + '" aria-label="Edit ' + E(book.title) + '" title="Edit in inventory"><i class="bi bi-pencil-square"></i></a>' : "") +
      "</div>";
    }
    return '<div class="d-flex gap-1 flex-wrap">' +
      '<button type="button" class="btn btn-sm btn-outline-soft" data-details="' + E(book.id) + '">Details</button>' +
      (canIssue ? '<a class="btn btn-sm btn-soft" href="checkout.html?bookId=' + encodeURIComponent(book.id) + '">Issue</a>' : "") +
    "</div>";
  }

  function renderGrid(results) {
    if (!results.length) {
      grid.innerHTML = "";
      return;
    }
    grid.innerHTML = results.map(function (book) {
      return UI.bookCard(book, { footer: actionButtons(book, false) });
    }).join("");
  }

  function renderTable(results) {
    if (!results.length) {
      tableBody.innerHTML = "";
      return;
    }
    tableBody.innerHTML = results.map(function (book) {
      var available = Number(book.availableCopies);
      var total = Number(book.totalCopies);
      return "<tr>" +
        '<td><div class="cell-book"><span class="mini-cover cover-' + Util.coverTone(book) + '">' +
          E(Util.initials(book.title)) + '</span><div class="meta"><div class="title">' + E(book.title) +
          '</div><div class="sub">' + E(book.author) + "</div></div></div></td>" +
        '<td class="nowrap tabular">' + E(book.isbn) + "</td>" +
        '<td><span class="badge-soft info">' + E(book.category) + "</span></td>" +
        '<td class="tabular">' + total + "</td>" +
        '<td class="tabular ' + (available === 0 ? "text-danger fw-semibold" : "") + '">' + available + "</td>" +
        "<td>" + UI.copyMeter(book) + "</td>" +
        "<td>" + UI.availabilityBadge(book) + "</td>" +
        "<td>" + actionButtons(book, true) + "</td>" +
      "</tr>";
    }).join("");
  }

  function updateEmptyState(results) {
    var hasFilters = state.term || state.category !== "all" || state.availability !== "all";
    if (results.length) {
      emptyEl.innerHTML = "";
      emptyEl.classList.add("d-none");
      return;
    }

    emptyEl.classList.remove("d-none");
    emptyEl.innerHTML = UI.emptyState({
      icon: "bi-search",
      title: hasFilters ? "No books match these filters" : "The catalogue is empty",
      message: hasFilters
        ? "Try a different title, author or ISBN, or clear the filters to see the full collection."
        : "No active titles have been catalogued yet. Librarians can add the first book from Inventory Management.",
      action: hasFilters
        ? '<button type="button" class="btn btn-brand" data-clear-filters><i class="bi bi-arrow-counterclockwise"></i>Clear all filters</button>'
        : (LMS.Permissions.isLibrarian()
          ? '<a href="inventory.html#add-book" class="btn btn-brand"><i class="bi bi-plus-lg"></i>Add a book</a>'
          : "")
    });
  }

  function render() {
    var results = getResults();
    countEl.innerHTML = "Showing <strong>" + results.length + "</strong> of " + LMS.Books.all().length + " titles";

    if (state.view === "grid") {
      gridWrap.classList.remove("d-none");
      tableWrap.classList.add("d-none");
      renderGrid(results);
    } else {
      gridWrap.classList.add("d-none");
      tableWrap.classList.remove("d-none");
      renderTable(results);
    }

    updateEmptyState(results);
  }

  function resetFilters() {
    state.term = "";
    state.category = "all";
    state.availability = "all";
    state.sort = "title-asc";
    searchEl.value = "";
    categoryEl.value = "all";
    availabilityEl.value = "all";
    sortEl.value = "title-asc";
    render();
  }

  function openDetails(bookId) {
    var book = LMS.Books.get(bookId);
    if (!book) {
      LMS.Toast.error("Book not found", "That title is no longer in the catalogue.");
      return;
    }

    var isLibrarian = LMS.Permissions.isLibrarian();
    var onLoan = LMS.Books.activeLoanCount(book.id);
    var activeLoans = LMS.Loans.list(function (loan) {
      return loan.bookId === book.id;
    }).filter(function (loan) { return LMS.Loans.isActive(loan); }).slice(0, 4);

    var loanRows = activeLoans.map(function (loan) {
      return '<div class="d-flex align-items-center gap-2 py-1" style="font-size:12px">' +
        UI.avatar(loan.studentName, { size: "xs" }) +
        '<span class="flex-grow-1 clamp-1">' + E(loan.studentName) + "</span>" +
        '<span class="text-muted-soft text-tiny">Due ' + E(Util.fmtDate(loan.dueDate)) + "</span>" +
        (loan.computedStatus === "overdue" ? UI.statusBadge("overdue") : "") +
      "</div>";
    }).join("");

    var modalEl = document.createElement("div");
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.innerHTML =
      '<div class="modal-dialog modal-dialog-centered modal-lg">' +
        '<div class="modal-content">' +
          '<div class="modal-header">' +
            '<div class="modal-ico teal"><i class="bi bi-book"></i></div>' +
            "<div><div class=\"modal-title\">" + E(book.title) + "</div>" +
            '<div class="modal-sub">' + E(book.author) + "</div></div>" +
            '<button type="button" class="btn-close ms-auto" data-bs-dismiss="modal" aria-label="Close"></button>' +
          "</div>" +
          '<div class="modal-body">' +
            '<div class="d-flex flex-wrap align-items-center gap-2 mb-3">' +
              UI.availabilityBadge(book) +
              '<span class="badge-soft info">' + E(book.category) + "</span>" +
              '<span class="badge-soft neutral"><i class="bi bi-upc-scan"></i>ISBN ' + E(book.isbn) + "</span>" +
            "</div>" +
            '<div class="row g-3">' +
              '<div class="col-sm-6"><div class="selection-card h-100">' +
                '<div class="kv-list">' +
                  '<div class="kv"><span>Total copies</span><span>' + book.totalCopies + "</span></div>" +
                  '<div class="kv"><span>Available now</span><span>' + book.availableCopies + "</span></div>" +
                  '<div class="kv"><span>On loan</span><span>' + onLoan + "</span></div>" +
                  '<div class="kv"><span>Added to catalogue</span><span>' + E(Util.fmtDate(book.addedAt)) + "</span></div>" +
                "</div>" +
              "</div></div>" +
              '<div class="col-sm-6"><div class="selection-card h-100">' +
                "<div class=\"form-section-title\" style=\"margin-bottom:8px\">Availability</div>" +
                UI.copyMeter(book) +
                '<p class="text-tiny text-muted-soft mt-2 mb-0">' +
                  (book.availableCopies > 0
                    ? book.availableCopies + " " + Util.pluralize(book.availableCopies, "copy", "copies") + " ready to borrow."
                    : "Every copy is currently on loan. Ask at the circulation desk for the next return.") +
                "</p>" +
              "</div></div>" +
            "</div>" +
            (isLibrarian
              ? '<div class="mt-3"><div class="form-section-title">Current borrowers</div>' +
                (loanRows || '<p class="text-tiny text-muted-soft mb-0">No active loans for this title.</p>') +
                "</div>"
              : '<div class="notice info mt-3"><i class="bi bi-info-circle"></i><div>' +
                "Students cannot issue loans directly. Visit the circulation desk with your student ID to borrow this title.</div></div>") +
          "</div>" +
          '<div class="modal-footer">' +
            '<button type="button" class="btn btn-outline-soft" data-bs-dismiss="modal">Close</button>' +
            (isLibrarian && book.availableCopies > 0
              ? '<a class="btn btn-brand" href="checkout.html?bookId=' + encodeURIComponent(book.id) + '"><i class="bi bi-bag-check"></i>Check out this book</a>'
              : "") +
            (isLibrarian ? '<a class="btn btn-soft" href="inventory.html?edit=' + encodeURIComponent(book.id) + '"><i class="bi bi-pencil-square"></i>Edit</a>' : "") +
          "</div>" +
        "</div>" +
      "</div>";

    document.body.appendChild(modalEl);
    var modal = window.bootstrap ? window.bootstrap.Modal.getOrCreateInstance(modalEl) : null;
    if (modal) modal.show();
    modalEl.addEventListener("hidden.bs.modal", function () {
      if (modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
    });
  }

  function exportCatalogue() {
    var results = getResults();
    if (!results.length) {
      LMS.Toast.warning("Nothing to export", "Adjust the filters so at least one book is listed.");
      return;
    }
    UI.exportCSV(
      "athenaeum-catalogue-" + Util.todayISO() + ".csv",
      ["Title", "Author", "ISBN", "Category", "Total Copies", "Available Copies", "Status", "Added"],
      results.map(function (book) {
        return [book.title, book.author, book.isbn, book.category, book.totalCopies, book.availableCopies,
          LMS.Books.availabilityState(book).label, book.addedAt];
      })
    );
    LMS.Toast.success("Catalogue exported", results.length + " " + Util.pluralize(results.length, "title") + " written to CSV.");
  }

  function syncUrl() {
    try {
      var url = new URL(window.location.href);
      if (state.term) url.searchParams.set("q", state.term);
      else url.searchParams.delete("q");
      url.hash = "";
      window.history.replaceState(null, "", url.toString());
    } catch (error) { /* non-critical */ }
  }

  function bind() {
    if (bound) return;
    bound = true;

    searchEl.addEventListener("input", Util.debounce(function () {
      state.term = searchEl.value;
      render();
      syncUrl();
    }, 160));

    categoryEl.addEventListener("change", function () {
      state.category = categoryEl.value;
      render();
    });

    availabilityEl.addEventListener("change", function () {
      state.availability = availabilityEl.value;
      render();
    });

    sortEl.addEventListener("change", function () {
      state.sort = sortEl.value;
      render();
    });

    var clearBtn = document.getElementById("clearFilters");
    if (clearBtn) clearBtn.addEventListener("click", resetFilters);

    var exportBtn = document.getElementById("exportCatalogue");
    if (exportBtn) exportBtn.addEventListener("click", exportCatalogue);

    document.querySelectorAll("#catalogueViewToggle button").forEach(function (button) {
      button.addEventListener("click", function () {
        state.view = button.getAttribute("data-view");
        document.querySelectorAll("#catalogueViewToggle button").forEach(function (other) {
          other.classList.toggle("active", other === button);
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        render();
      });
    });

    document.getElementById("content").addEventListener("click", function (event) {
      var details = event.target.closest("[data-details]");
      if (details) {
        openDetails(details.getAttribute("data-details"));
        return;
      }
      if (event.target.closest("[data-clear-filters]")) resetFilters();
    });
  }

  function populateCategories() {
    var categories = LMS.Books.categories();
    categoryEl.innerHTML = '<option value="all">All categories</option>' +
      categories.map(function (category) {
        return '<option value="' + E(category) + '">' + E(category) + "</option>";
      }).join("");
    categoryEl.value = "all";
  }

  LMS.pages = LMS.pages || {};
  LMS.pages.catalogue = {
    init: function () {
      searchEl = document.getElementById("catalogueSearch");
      categoryEl = document.getElementById("categoryFilter");
      availabilityEl = document.getElementById("availabilityFilter");
      sortEl = document.getElementById("sortSelect");
      grid = document.getElementById("catalogueGrid");
      tableBody = document.getElementById("catalogueTableBody");
      countEl = document.getElementById("resultsCount");
      emptyEl = document.getElementById("catalogueEmpty");
      gridWrap = document.getElementById("catalogueGridWrap");
      tableWrap = document.getElementById("catalogueTableWrap");
      if (!searchEl || !grid) return;

      populateCategories();

      var query = UI.queryParam("q");
      var availability = UI.queryParam("availability");
      if (query) state.term = query;
      if (availability && ["all", "available", "unavailable", "low"].indexOf(availability) !== -1) {
        state.availability = availability;
      }

      searchEl.value = state.term;
      availabilityEl.value = state.availability;

      bind();
      render();
    }
  };
})(window.LMS = window.LMS || {});
