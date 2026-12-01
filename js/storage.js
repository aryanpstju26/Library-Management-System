/* ==========================================================================
   storage.js — safe localStorage persistence layer
   Keys: library_books | library_students | library_loans | library_settings
         | library_session | library_accounts
   ========================================================================== */
(function (LMS) {
  "use strict";

  var KEYS = {
    books: "library_books",
    students: "library_students",
    loans: "library_loans",
    settings: "library_settings",
    session: "library_session",
    accounts: "library_accounts"
  };

  var SCHEMA_VERSION = 1;

  var DEFAULT_SETTINGS = {
    libraryName: "Athenaeum Library",
    tagline: "Institutional Library Network",
    loanPeriodDays: 21,
    maxLoansPerStudent: 4,
    demoStudentId: "STU-1001",
    librarianName: "Ava Mitchell",
    librarianEmail: "ava.mitchell@athenaeum.edu",
    dueSoonDays: 3,
    schemaVersion: SCHEMA_VERSION
  };

  var DEFAULT_SESSION = {
    role: "librarian",
    studentId: "STU-1001",
    authenticated: false,
    username: null,
    signedInAt: null
  };

  function readJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback === undefined ? null : fallback;
      return JSON.parse(raw);
    } catch (error) {
      console.warn("[Athenaeum] Could not read " + key + ":", error);
      return fallback === undefined ? null : fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("[Athenaeum] Could not persist " + key + ":", error);
      if (LMS.Toast) {
        LMS.Toast.error("Storage unavailable", "Your browser blocked local storage. Changes will not survive a refresh.");
      }
      return false;
    }
  }

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  var Store = {
    /**
     * Safe initialisation: seeds sample data only when the books key is absent.
     * Existing records (even an intentionally empty array) are never overwritten.
     */
    init: function () {
      var existingBooks = readJSON(KEYS.books, null);
      var firstRun = !isArray(existingBooks);

      if (firstRun) {
        this.seed();
        return { seeded: true };
      }

      if (!isArray(readJSON(KEYS.students, null))) writeJSON(KEYS.students, []);
      this.renameDemoStudent();
      if (!isArray(readJSON(KEYS.loans, null))) writeJSON(KEYS.loans, []);
      if (!isArray(readJSON(KEYS.accounts, null))) writeJSON(KEYS.accounts, []);

      var settings = readJSON(KEYS.settings, null);
      if (!settings || typeof settings !== "object") {
        writeJSON(KEYS.settings, this.defaultSettings());
      } else {
        writeJSON(KEYS.settings, Object.assign({}, DEFAULT_SETTINGS, settings, { schemaVersion: SCHEMA_VERSION }));
      }

      if (!readJSON(KEYS.session, null)) writeJSON(KEYS.session, DEFAULT_SESSION);

      return { seeded: false };
    },

    /**
     * Renames the bundled sample student in a stored demo dataset that still has
     * the old seed identity. The student ID is unchanged, so loans and borrowing
     * history stay attached to the same person.
     */
    renameDemoStudent: function () {
      var students = readJSON(KEYS.students, null);
      if (!isArray(students)) return false;

      var renamed = false;
      students.forEach(function (student) {
        if (student.id === DEFAULT_SETTINGS.demoStudentId &&
            student.name === "Aisha Rahman" &&
            student.email === "aisha.rahman@athenaeum.edu") {
          student.name = "Aarav Sharma";
          student.email = "aarav.sharma@athenaeum.edu";
          renamed = true;
        }
      });

      if (renamed) writeJSON(KEYS.students, students);
      return renamed;
    },

    defaultSettings: function () {
      return Object.assign({}, DEFAULT_SETTINGS);
    },

    /** Replace all persisted data with the curated demo dataset. */
    seed: function (data) {
      var payload = data || LMS.SampleData.build();
      writeJSON(KEYS.books, payload.books);
      writeJSON(KEYS.students, payload.students);
      writeJSON(KEYS.loans, payload.loans);
      writeJSON(KEYS.settings, Object.assign({}, DEFAULT_SETTINGS, payload.settings || {}));
      writeJSON(KEYS.session, Object.assign({}, DEFAULT_SESSION, {
        studentId: (payload.settings && payload.settings.demoStudentId) || DEFAULT_SESSION.studentId
      }));
      return payload;
    },

    resetDemoData: function () {
      LMS.Permissions.require("data:reset");
      var session = this.getSession();
      this.seed();
      // A reset replaces the session key, so keep a valid sign-in across the reload.
      if (session.authenticated === true) {
        this.setSession({
          authenticated: true,
          username: session.username,
          name: session.name,
          role: session.role,
          studentId: session.studentId,
          signedInAt: session.signedInAt
        });
      }
      return true;
    },

    getBooks: function () {
      return readJSON(KEYS.books, []);
    },
    setBooks: function (books) {
      return writeJSON(KEYS.books, books || []);
    },

    getStudents: function () {
      return readJSON(KEYS.students, []);
    },
    setStudents: function (students) {
      return writeJSON(KEYS.students, students || []);
    },

    /** Accounts created from the sign-up page (demo credentials, stored locally). */
    getAccounts: function () {
      return readJSON(KEYS.accounts, []);
    },
    addAccount: function (account) {
      var list = this.getAccounts();
      list.push(account);
      return writeJSON(KEYS.accounts, list);
    },

    getLoans: function () {
      return readJSON(KEYS.loans, []);
    },
    setLoans: function (loans) {
      return writeJSON(KEYS.loans, loans || []);
    },

    getSettings: function () {
      var stored = readJSON(KEYS.settings, null);
      if (!stored || typeof stored !== "object") return this.defaultSettings();
      return Object.assign({}, DEFAULT_SETTINGS, stored);
    },
    saveSettings: function (patch) {
      LMS.Permissions.require("settings:edit");
      var next = Object.assign({}, this.getSettings(), patch || {}, { schemaVersion: SCHEMA_VERSION });
      writeJSON(KEYS.settings, next);
      return next;
    },

    getSession: function () {
      var session = readJSON(KEYS.session, null);
      if (!session || !session.role) return Object.assign({}, DEFAULT_SESSION);
      return Object.assign({}, DEFAULT_SESSION, session);
    },
    setSession: function (patch) {
      var next = Object.assign({}, this.getSession(), patch || {});
      writeJSON(KEYS.session, next);
      return next;
    },

    /** Approximate per-key storage usage in bytes. */
    usage: function () {
      var rows = [];
      Object.keys(KEYS).forEach(function (name) {
        var key = KEYS[name];
        var raw = window.localStorage.getItem(key) || "";
        rows.push({ key: key, bytes: raw.length * 2, records: 0 });
      });
      var counts = {
        books: this.getBooks().length,
        students: this.getStudents().length,
        loans: this.getLoans().length,
        accounts: this.getAccounts().length
      };
      rows.forEach(function (row) {
        var parts = row.key.split("_");
        var name = parts[parts.length - 1];
        if (counts[name] !== undefined) row.records = counts[name];
      });
      var total = rows.reduce(function (sum, row) { return sum + row.bytes; }, 0);
      return { rows: rows, total: total, limit: 5 * 1024 * 1024 };
    },

    exportData: function () {
      LMS.Permissions.require("data:export");
      return {
        exportedAt: new Date().toISOString(),
        app: "Athenaeum Library OS",
        schemaVersion: SCHEMA_VERSION,
        books: this.getBooks(),
        students: this.getStudents(),
        loans: this.getLoans(),
        settings: this.getSettings()
      };
    }
  };

  LMS.Store = Store;
})(window.LMS = window.LMS || {});
