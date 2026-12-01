/* ==========================================================================
   auth.js — demo sign-in, sign-up, session validation and sign-out
   Credentials are checked in JavaScript against local demo accounts and
   accounts created on the sign-up page. Classroom authentication, not a
   production security boundary.
   ========================================================================== */
(function (LMS) {
  "use strict";

  var LIBRARIAN_USERNAME = "ava.mitchell";
  var LIBRARIAN_PASSWORD = "athenaeum123";
  var STUDENT_PASSWORD = "student123";
  var DEMO_STUDENT_USERNAME = "aarav.sharma";
  var DEFAULT_COURSE = "General Studies";

  var PAGES = [
    "dashboard", "catalogue", "inventory", "checkout",
    "active-loans", "loan-history", "my-books", "settings"
  ];

  class AuthError extends Error {
    constructor(message, field) {
      super(message);
      this.name = "AuthError";
      this.field = field || null;
    }
  }

  function normalize(value) {
    return String(value || "").trim().toLowerCase();
  }

  function accounts() {
    return LMS.Store.getAccounts();
  }

  function librarianAccount() {
    var settings = LMS.Store.getSettings();
    var name = settings.librarianName || "Ava Mitchell";
    return {
      role: "librarian",
      roleLabel: "Librarian",
      name: name,
      title: "Head Librarian",
      username: LIBRARIAN_USERNAME,
      email: settings.librarianEmail || "ava.mitchell@athenaeum.edu",
      password: LIBRARIAN_PASSWORD,
      note: "Full catalogue, inventory & circulation"
    };
  }

  function demoStudentRecord() {
    var settings = LMS.Store.getSettings();
    var students = LMS.Store.getStudents();
    for (var i = 0; i < students.length; i++) {
      if (students[i].id === settings.demoStudentId) return students[i];
    }
    return students[0] || null;
  }

  /** The sample student signs in with a readable username; other students keep their ID. */
  function studentUsername(student) {
    var demo = demoStudentRecord();
    return demo && student && demo.id === student.id ? DEMO_STUDENT_USERNAME : student.studentId;
  }

  function studentAccount(student, password, record) {
    return {
      role: "student",
      roleLabel: "Student",
      name: record && record.name ? record.name : student.name,
      title: (student.course || DEFAULT_COURSE) + " · Year " + (student.year || 1),
      username: record ? record.username : studentUsername(student),
      email: record ? record.email : student.email,
      password: password || STUDENT_PASSWORD,
      studentId: student.id,
      note: "Catalogue & own borrowing records"
    };
  }

  function findStudent(key) {
    var needle = normalize(key);
    if (!needle) return null;
    var students = LMS.Store.getStudents();
    for (var i = 0; i < students.length; i++) {
      var student = students[i];
      if (normalize(student.studentId) === needle ||
          normalize(student.id) === needle ||
          normalize(student.email) === needle ||
          normalize(studentUsername(student)) === needle) {
        return student;
      }
    }
    return null;
  }

  /** A created account always has a matching student record, so "My Books" is personal. */
  function ensureStudentRecord(record) {
    var students = LMS.Store.getStudents();
    for (var i = 0; i < students.length; i++) {
      if (students[i].id === record.studentId || students[i].studentId === record.studentId) {
        return students[i];
      }
    }
    var created = {
      id: record.studentId,
      studentId: record.studentId,
      name: record.name,
      email: record.email,
      course: record.course || DEFAULT_COURSE,
      year: record.year || 1,
      joinedAt: LMS.Util.todayISO()
    };
    students.push(created);
    LMS.Store.setStudents(students);
    return created;
  }

  function accountFromRecord(record) {
    if (record.role === "student") {
      return studentAccount(ensureStudentRecord(record), record.password, record);
    }
    return {
      role: "librarian",
      roleLabel: "Librarian",
      name: record.name,
      title: "Librarian",
      username: record.username,
      email: record.email,
      password: record.password,
      note: "Registered librarian account"
    };
  }

  function findAccount(input) {
    var key = normalize(input);
    if (!key) return null;

    var created = accounts();
    for (var i = 0; i < created.length; i++) {
      if (normalize(created[i].username) === key) return accountFromRecord(created[i]);
    }

    var librarian = librarianAccount();
    if (key === normalize(librarian.username) || key === normalize(librarian.email)) return librarian;

    var student = findStudent(key);
    return student ? studentAccount(student) : null;
  }

  function usernameExists(username) {
    var key = normalize(username);
    var created = accounts();
    for (var i = 0; i < created.length; i++) {
      if (normalize(created[i].username) === key) return true;
    }
    var librarian = librarianAccount();
    if (key === normalize(librarian.username) || key === normalize(librarian.email)) return true;
    if (key === normalize(DEMO_STUDENT_USERNAME)) return true;
    return !!findStudent(key);
  }

  function nextAccountId() {
    var next = 1;
    accounts().forEach(function (account) {
      var match = /^ACC-(\d+)$/.exec(String(account.id || ""));
      if (match) next = Math.max(next, parseInt(match[1], 10) + 1);
    });
    return "ACC-" + (next < 10 ? "00" + next : next < 100 ? "0" + next : next);
  }

  function nextStudentId() {
    var highest = 1000;
    function consider(value) {
      var match = /^STU-(\d+)$/.exec(String(value || ""));
      if (match) highest = Math.max(highest, parseInt(match[1], 10));
    }
    LMS.Store.getStudents().forEach(function (student) {
      consider(student.studentId);
      consider(student.id);
    });
    accounts().forEach(function (account) { consider(account.studentId); });
    return "STU-" + (highest + 1);
  }

  function homeFor(role) {
    return role === "student" ? "my-books.html" : "dashboard.html";
  }

  function inPagesFolder() {
    return /\/pages\//.test(window.location.pathname);
  }

  /** The sign-in page is the site root document. */
  function loginPath() {
    return inPagesFolder() ? "../index.html" : "index.html";
  }

  /** Resolves an app page name (e.g. from homeFor/safeNext) for the current folder. */
  function pageHref(page) {
    return (inPagesFolder() ? "" : "pages/") + page;
  }

  /** Only allow known app pages, and only when the signed-in role may open them. */
  function safeNext(next, role) {
    var cleaned = String(next || "").split("?")[0].split("#")[0];
    var page = cleaned.replace(/^.*\//, "").replace(/\.html$/i, "");
    if (PAGES.indexOf(page) !== -1 && LMS.Permissions.canAccessPage(page)) {
      return page + ".html";
    }
    return homeFor(role);
  }

  var Auth = {
    AuthError: AuthError,

    /** Validates username, password and the selected role, then stores the session. */
    signIn: function (username, password, role) {
      var user = String(username || "").trim();
      var pass = String(password || "");

      if (!user) throw new AuthError("Enter your username or student ID.", "username");
      if (!pass) throw new AuthError("Enter your password.", "password");
      if (role !== "librarian" && role !== "student") {
        throw new AuthError("Choose the role you want to sign in with.", "role");
      }

      var account = findAccount(user);
      if (!account) {
        throw new AuthError('No account matches "' + user + '". Check the username or create an account.', "username");
      }
      if (account.password !== pass) {
        throw new AuthError("Incorrect password for " + account.username + ". Check the credentials and try again.", "password");
      }
      if (account.role !== role) {
        throw new AuthError(
          "This account is registered as a " + account.roleLabel + ". Select the " + account.roleLabel + " role to continue.",
          "role"
        );
      }

      LMS.Store.setSession({
        authenticated: true,
        username: account.username,
        name: account.name,
        role: account.role,
        studentId: account.studentId || LMS.Store.getSettings().demoStudentId,
        signedInAt: new Date().toISOString()
      });

      return account;
    },

    /**
     * Creates a librarian or student account in this browser and returns it.
     * Student accounts also get a library record so their loans stay personal.
     */
    signUp: function (input) {
      input = input || {};
      var name = String(input.name || "").replace(/\s+/g, " ").trim();
      var username = String(input.username || "").trim();
      var password = String(input.password || "");
      var confirm = String(input.confirm || "");
      var role = input.role;

      if (role !== "librarian" && role !== "student") {
        throw new AuthError("Choose whether you are creating a Librarian or Student account.", "role");
      }
      if (name.length < 2) throw new AuthError("Enter your full name (at least 2 characters).", "name");
      if (name.length > 60) throw new AuthError("Keep your name under 60 characters.", "name");
      if (!username) throw new AuthError("Choose a username.", "username");
      if (!/^[a-z0-9._@-]{3,40}$/i.test(username)) {
        throw new AuthError("Usernames use 3–40 letters, numbers, dots, dashes, underscores or @.", "username");
      }
      if (usernameExists(username)) {
        throw new AuthError('The username "' + username + '" is already taken. Try another one.', "username");
      }
      if (password.length < 6) throw new AuthError("Choose a password with at least 6 characters.", "password");
      if (password !== confirm) throw new AuthError("The two passwords do not match.", "confirm");

      var record = {
        id: nextAccountId(),
        role: role,
        name: name,
        username: username,
        email: /@/.test(username) ? username.toLowerCase() : username.toLowerCase() + "@athenaeum.edu",
        password: password,
        createdAt: new Date().toISOString()
      };

      if (role === "student") {
        record.studentId = nextStudentId();
        record.course = DEFAULT_COURSE;
        record.year = 1;
      }

      if (!LMS.Store.addAccount(record)) {
        throw new AuthError("The account could not be saved. Allow local storage in this browser and try again.", "username");
      }
      if (role === "student") ensureStudentRecord(record);

      return accountFromRecord(record);
    },

    /** The authenticated account, or null when the stored session is absent or inconsistent. */
    currentAccount: function () {
      var session = LMS.Store.getSession();
      if (session.authenticated !== true) return null;

      var account = findAccount(session.username);
      if (!account || account.role !== session.role) return null;
      if (account.role === "student" && session.studentId !== account.studentId) return null;

      return account;
    },

    isSignedIn: function () {
      return !!this.currentAccount();
    },

    /** Redirects to the sign-in page and returns false when there is no valid session. */
    requireSignIn: function (page) {
      if (this.isSignedIn()) return true;
      var target = loginPath();
      if (page) target += "?next=" + encodeURIComponent(page + ".html");
      window.location.replace(target);
      return false;
    },

    signOut: function () {
      LMS.Store.setSession({
        authenticated: false,
        username: null,
        name: null,
        signedInAt: null
      });
      window.location.replace(loginPath());
    },

    homeFor: homeFor,
    safeNext: safeNext,
    loginPath: loginPath,
    pageHref: pageHref,

    /** Credentials surfaced on the sign-in page so the demo stays self-documenting. */
    demoCredentials: function () {
      var list = [librarianAccount()];
      var student = demoStudentRecord();
      if (student) list.push(studentAccount(student));

      return list;
    }
  };

  LMS.Auth = Auth;
})(window.LMS = window.LMS || {});
