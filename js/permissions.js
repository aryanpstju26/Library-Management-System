/* ==========================================================================
   permissions.js — role model & protected action guards
   NOTE: This is a front-end classroom demonstration, not real authentication.
   Privileged mutations call a guard inside the data layer (books, loans and
   storage), so hiding a button is never the only protection.
   ========================================================================== */
(function (LMS) {
  "use strict";

  var ROLES = { LIBRARIAN: "librarian", STUDENT: "student" };

  var ACTIONS = {
    "book:create": ["librarian"],
    "book:edit": ["librarian"],
    "book:archive": ["librarian"],
    "book:restore": ["librarian"],
    "loan:checkout": ["librarian"],
    "loan:return": ["librarian"],
    "settings:edit": ["librarian"],
    "data:reset": ["librarian"],
    "data:export": ["librarian"]
  };

  var PAGE_ACCESS = {
    dashboard: ["librarian", "student"],
    catalogue: ["librarian", "student"],
    inventory: ["librarian"],
    checkout: ["librarian"],
    "active-loans": ["librarian"],
    "loan-history": ["librarian"],
    "my-books": ["student"],
    settings: ["librarian"]
  };

  class PermissionError extends Error {
    constructor(message, action) {
      super(message || "You do not have permission to perform this action.");
      this.name = "PermissionError";
      this.action = action || null;
    }
  }

  function currentSession() {
    return LMS.Store.getSession();
  }

  function librarianUser() {
    var settings = LMS.Store.getSettings();
    var account = LMS.Auth && LMS.Auth.currentAccount ? LMS.Auth.currentAccount() : null;
    var registered = account && account.role === "librarian" ? account : null;
    var name = (registered && registered.name) || settings.librarianName || "Ava Mitchell";
    var email = (registered && registered.email) || settings.librarianEmail || "ava.mitchell@athenaeum.edu";
    return {
      id: "LIB-001",
      name: name,
      email: email,
      role: "librarian",
      roleLabel: "Librarian",
      title: registered ? "Librarian" : "Head Librarian",
      initials: LMS.Util.initials(name)
    };
  }

  function demoStudent() {
    var settings = LMS.Store.getSettings();
    var session = currentSession();
    var students = LMS.Store.getStudents();
    var id = session.studentId || settings.demoStudentId;
    var student = students.filter(function (item) { return item.id === id; })[0];
    if (!student) student = students[0] || null;
    return student;
  }

  var Permissions = {
    PermissionError: PermissionError,

    getRole: function () {
      var role = currentSession().role;
      return role === ROLES.STUDENT ? ROLES.STUDENT : ROLES.LIBRARIAN;
    },

    isLibrarian: function () {
      return this.getRole() === ROLES.LIBRARIAN;
    },

    isStudent: function () {
      return this.getRole() === ROLES.STUDENT;
    },

    /** Current signed-in person (librarian or the selected demo student). */
    getUser: function () {
      if (this.isLibrarian()) return librarianUser();
      var student = demoStudent();
      if (!student) {
        return {
          id: "STU-0000",
          name: "Guest Student",
          email: "guest@athenaeum.edu",
          role: "student",
          roleLabel: "Student",
          title: "No student record",
          initials: "GS"
        };
      }
      return {
        id: student.id,
        studentId: student.studentId,
        name: student.name,
        email: student.email,
        course: student.course,
        year: student.year,
        role: "student",
        roleLabel: "Student",
        title: student.course + " · Year " + student.year,
        initials: LMS.Util.initials(student.name)
      };
    },

    getStudentRecord: function () {
      return this.isStudent() ? demoStudent() : null;
    },

    can: function (action) {
      var allowed = ACTIONS[action];
      if (!allowed) return false;
      return allowed.indexOf(this.getRole()) !== -1;
    },

    /** Throws unless the current role may perform `action`. */
    require: function (action, message) {
      if (!this.can(action)) {
        var role = this.getRole();
        throw new PermissionError(
          message || (role === ROLES.STUDENT
            ? "Librarian access required — students cannot perform this action."
            : "This action is not available for your role."),
          action
        );
      }
      return true;
    },

    /** True when the active role may open `page`. */
    canAccessPage: function (page) {
      var allowed = PAGE_ACCESS[page];
      return !allowed || allowed.indexOf(this.getRole()) !== -1;
    }
  };

  LMS.Permissions = Permissions;
})(window.LMS = window.LMS || {});
