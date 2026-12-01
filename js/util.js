/* ==========================================================================
   util.js — shared, dependency-free helpers
   ========================================================================== */
(function (LMS) {
  "use strict";

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /** Local-midnight ISO date (YYYY-MM-DD) for a Date object. */
  function toISO(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function parseISO(iso) {
    if (!iso || typeof iso !== "string") return null;
    var parts = iso.slice(0, 10).split("-");
    if (parts.length !== 3) return null;
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    if (!y || !m || !d) return null;
    var date = new Date(y, m - 1, d);
    return isNaN(date.getTime()) ? null : date;
  }

  function todayISO() {
    return toISO(new Date());
  }

  function addDays(iso, days) {
    var date = parseISO(iso);
    if (!date) return "";
    date.setDate(date.getDate() + Number(days || 0));
    return toISO(date);
  }

  /** Whole days from `from` to `to` (positive when `to` is later). */
  function diffDays(fromISO, toISOValue) {
    var a = parseISO(fromISO);
    var b = parseISO(toISOValue);
    if (!a || !b) return 0;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function fmtDate(iso, opts) {
    var date = parseISO(iso);
    if (!date) return "—";
    opts = opts || {};
    var label = date.getDate() + " " + MONTHS[date.getMonth()] + " " + date.getFullYear();
    if (opts.withWeekday) {
      var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      label = days[date.getDay()] + ", " + label;
    }
    return label;
  }

  function escapeHTML(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  var AVATAR_TONES = ["indigo", "teal", "coral", "amber", "slate"];

  function avatarTone(seed) {
    var text = String(seed || "");
    var hash = 0;
    for (var i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 9973;
    return AVATAR_TONES[hash % AVATAR_TONES.length];
  }

  var COVER_TONES = ["navy", "indigo", "teal", "lavender", "coral", "amber", "blue", "slate", "green"];
  var CATEGORY_TONES = {
    Fiction: "indigo",
    History: "amber",
    Technology: "navy",
    Design: "coral",
    "Self Development": "teal",
    Thriller: "slate",
    Memoir: "lavender",
    Finance: "green",
    Science: "blue",
    Psychology: "lavender",
    Business: "navy",
    Philosophy: "amber",
    Productivity: "teal",
    Cooking: "coral",
    "Sci-Fi": "blue",
    Reference: "slate",
    Poetry: "coral",
    Biography: "green"
  };

  function coverTone(book) {
    if (book && CATEGORY_TONES[book.category]) return CATEGORY_TONES[book.category];
    var text = String((book && (book.title || book.id)) || "");
    var hash = 0;
    for (var i = 0; i < text.length; i++) hash = (hash * 17 + text.charCodeAt(i)) % 999;
    return COVER_TONES[hash % COVER_TONES.length];
  }

  function debounce(fn, wait) {
    var timer;
    return function () {
      var args = arguments;
      var ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait || 250);
    };
  }

  function pluralize(count, singular, plural) {
    return count === 1 ? singular : (plural || singular + "s");
  }

  function nextSequence(items, prefix, padLength, field) {
    field = field || "id";
    var max = 0;
    (items || []).forEach(function (item) {
      var raw = String(item[field] || "");
      var match = raw.match(/(\d+)\s*$/);
      if (match) max = Math.max(max, Number(match[1]));
    });
    return prefix + String(max + 1).padStart(padLength || 3, "0");
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  LMS.Util = {
    todayISO: todayISO,
    addDays: addDays,
    diffDays: diffDays,
    fmtDate: fmtDate,
    escape: escapeHTML,
    initials: initials,
    avatarTone: avatarTone,
    coverTone: coverTone,
    debounce: debounce,
    pluralize: pluralize,
    nextSequence: nextSequence,
    downloadFile: downloadFile
  };
})(window.LMS = window.LMS || {});
