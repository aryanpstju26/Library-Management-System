/* ==========================================================================
   students.js — student directory logic
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Store = LMS.Store;

  var Students = {
    all: function () {
      return Store.getStudents().slice();
    },

    get: function (id) {
      return Store.getStudents().filter(function (student) { return student.id === id; })[0] || null;
    },

    /** Join students with their active / returned loan counts. */
    withStats: function () {
      var loans = Store.getLoans();
      var settings = Store.getSettings();
      var limit = Number(settings.maxLoansPerStudent) || 4;

      return this.all().map(function (student) {
        var own = loans.filter(function (loan) { return loan.studentId === student.id; });
        var active = own.filter(function (loan) { return loan.status === "active" && !loan.returnDate; });
        var overdue = active.filter(function (loan) {
          return LMS.Loans.isOverdue(loan);
        });
        return Object.assign({}, student, {
          activeCount: active.length,
          overdueCount: overdue.length,
          totalBorrowed: own.length,
          limit: limit,
          atLimit: active.length >= limit
        });
      });
    },

    /** Search helper used by the checkout picker. */
    search: function (term) {
      var query = String(term || "").trim().toLowerCase();
      var list = this.withStats();
      if (!query) return list;
      return list.filter(function (student) {
        return [student.name, student.studentId, student.email, student.course]
          .join(" ")
          .toLowerCase()
          .indexOf(query) !== -1;
      });
    },
  };

  LMS.Students = Students;
})(window.LMS = window.LMS || {});
