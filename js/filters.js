/* ==========================================================================
   filters.js — generic search, sort and filter helpers
   ========================================================================== */
(function (LMS) {
  "use strict";

  function valueOf(item, key, accessors) {
    if (accessors && typeof accessors[key] === "function") return accessors[key](item);
    return item[key];
  }

  var Filters = {
    /** Case-insensitive multi-field contains search. */
    match: function (item, term, fields) {
      var query = String(term || "").trim().toLowerCase();
      if (!query) return true;
      return fields.some(function (field) {
        var value = typeof field === "function" ? field(item) : item[field];
        return String(value === undefined || value === null ? "" : value).toLowerCase().indexOf(query) !== -1;
      });
    },

    sort: function (items, key, direction, accessors) {
      if (!key) return items.slice();
      var dir = direction === "desc" ? -1 : 1;
      return items.slice().sort(function (a, b) {
        var va = valueOf(a, key, accessors);
        var vb = valueOf(b, key, accessors);

        if (typeof va === "number" && typeof vb === "number") {
          return (va - vb) * dir;
        }

        var sa = String(va === undefined || va === null ? "" : va);
        var sb = String(vb === undefined || vb === null ? "" : vb);
        return sa.localeCompare(sb, undefined, { numeric: true, sensitivity: "base" }) * dir;
      });
    }
  };

  LMS.Filters = Filters;
})(window.LMS = window.LMS || {});
