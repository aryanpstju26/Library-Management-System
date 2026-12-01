/* ==========================================================================
   ui.js — reusable rendering helpers (badges, covers, empty states, CSV)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;

  var STATUS_META = {
    active: { label: "Active", className: "active-loan", icon: "bi-arrow-repeat" },
    "due-soon": { label: "Due soon", className: "due-soon", icon: "bi-clock" },
    overdue: { label: "Overdue", className: "overdue", icon: "bi-exclamation-triangle" },
    returned: { label: "Returned", className: "returned", icon: "bi-check2-circle" },
    "returned-late": { label: "Returned late", className: "overdue", icon: "bi-clock-history" },
    archived: { label: "Archived", className: "archived", icon: "bi-archive" }
  };

  var AVAILABILITY_META = {
    available: { label: "Available", className: "available", icon: "bi-check-circle" },
    low: { label: "Low stock", className: "low", icon: "bi-exclamation-circle" },
    unavailable: { label: "Unavailable", className: "unavailable", icon: "bi-x-circle" },
    archived: { label: "Archived", className: "archived", icon: "bi-archive" }
  };

  function statusBadge(status) {
    var meta = STATUS_META[status] || STATUS_META.active;
    return '<span class="badge-soft ' + meta.className + '"><i class="bi ' + meta.icon + '"></i>' + E(meta.label) + "</span>";
  }

  function availabilityBadge(book) {
    var state = LMS.Books.availabilityState(book);
    var meta = AVAILABILITY_META[state.key] || AVAILABILITY_META.available;
    return '<span class="badge-soft ' + meta.className + '">' +
      '<i class="bi ' + meta.icon + '"></i>' + E(meta.label) + "</span>";
  }

  function copyMeter(book) {
    var total = Number(book.totalCopies) || 0;
    var available = Number(book.availableCopies) || 0;
    var pct = total > 0 ? Math.round((available / total) * 100) : 0;
    var tone = available <= 0 ? "none" : (available <= Math.max(1, total * 0.25) ? "low" : "");
    var title = available + " of " + total + " copies available";
    return '<span class="copy-meter" title="' + title + '">' +
      '<span class="bar"><span class="' + tone + '" style="width:' + pct + '%"></span></span>' +
      '<span class="num"><b>' + available + "</b>/" + total + "</span>" +
      "</span>";
  }

  function cover(book, options) {
    options = options || {};
    var tone = Util.coverTone(book);
    var showStatus = options.showStatus !== false;
    return '<div class="book-cover cover-' + tone + '">' +
      '<span class="cover-cat">' + E(book.category) + "</span>" +
      (showStatus ? '<span class="cover-map">' + availabilityBadge(book) + "</span>" : "") +
      '<span class="cover-initials">' + E(Util.initials(book.title)) + "</span>" +
      "</div>";
  }

  function avatar(name, options) {
    options = options || {};
    var tone = options.tone || Util.avatarTone(name);
    var size = options.size ? " " + options.size : "";
    var cls = tone === "indigo" ? "avatar" : "avatar " + tone;
    return '<span class="' + cls + size + '">' + E(Util.initials(name)) + "</span>";
  }

  function emptyState(options) {
    options = options || {};
    return '<div class="empty-state ' + (options.compact ? "compact" : "") + '">' +
      '<div class="empty-icon"><i class="bi ' + (options.icon || "bi-inbox") + '"></i></div>' +
      "<h3>" + E(options.title || "Nothing here yet") + "</h3>" +
      "<p>" + E(options.message || "") + "</p>" +
      (options.action || "") +
      "</div>";
  }

  /**
   * Book tile used by the catalogue grid (and anywhere a visual book helps).
   * options: { footer: html }
   */
  function bookCard(book, options) {
    options = options || {};
    return '<article class="book-card" data-book-id="' + E(book.id) + '">' +
      cover(book) +
      '<div class="book-card-body">' +
        '<div class="book-card-title clamp-2">' + E(book.title) + "</div>" +
        '<div class="book-card-author clamp-1">' + E(book.author) + "</div>" +
        '<div class="book-card-isbn">ISBN ' + E(book.isbn) + "</div>" +
        '<div class="book-card-foot">' +
          '<span class="copies"><b>' + book.availableCopies + "</b> of " + book.totalCopies + " available</span>" +
          (options.footer || "") +
        "</div>" +
      "</div>" +
    "</article>";
  }

  function exportCSV(filename, headers, rows) {
    var escapeCell = function (value) {
      var text = value === null || value === undefined ? "" : String(value);
      return '"' + text.replace(/"/g, '""') + '"';
    };
    var lines = [headers.map(escapeCell).join(",")];
    rows.forEach(function (row) {
      lines.push(row.map(escapeCell).join(","));
    });
    Util.downloadFile(filename, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8;");
    return rows.length;
  }

  function dueLabel(loan) {
    if (!LMS.Loans.isActive(loan)) return "Returned " + Util.fmtDate(loan.returnDate);
    var remaining = Util.diffDays(Util.todayISO(), loan.dueDate);
    if (remaining < 0) return Math.abs(remaining) + " " + Util.pluralize(Math.abs(remaining), "day") + " overdue";
    if (remaining === 0) return "Due today";
    if (remaining === 1) return "Due tomorrow";
    return "Due in " + remaining + " days";
  }

  function queryParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch (error) {
      return "";
    }
  }

  LMS.UI = {
    STATUS_META: STATUS_META,
    statusBadge: statusBadge,
    availabilityBadge: availabilityBadge,
    copyMeter: copyMeter,
    cover: cover,
    avatar: avatar,
    emptyState: emptyState,
    bookCard: bookCard,
    exportCSV: exportCSV,
    dueLabel: dueLabel,
    queryParam: queryParam
  };
})(window.LMS = window.LMS || {});
