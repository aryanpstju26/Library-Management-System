/* ==========================================================================
   settings.js — library configuration, demo identity and data management
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;
  var UI = LMS.UI;

  var bound = false;
  var els = {};

  function cacheEls() {
    els.form = document.getElementById("settingsForm");
    els.name = document.getElementById("settingsLibraryName");
    els.loanPeriod = document.getElementById("settingsLoanPeriod");
    els.maxLoans = document.getElementById("settingsMaxLoans");
    els.demoStudent = document.getElementById("settingsDemoStudent");
    els.librarianName = document.getElementById("settingsLibrarianName");
    els.librarianEmail = document.getElementById("settingsLibrarianEmail");
    els.summary = document.getElementById("settingsSummary");
    els.storage = document.getElementById("storagePanel");
    els.rolePanel = document.getElementById("rolePanel");
  }

  function populateStudents(selected) {
    var students = LMS.Store.getStudents();
    els.demoStudent.innerHTML = students.map(function (student) {
      return '<option value="' + E(student.id) + '">' + E(student.name) + " · " + E(student.studentId) + "</option>";
    }).join("");
    els.demoStudent.value = selected || (students[0] ? students[0].id : "");
  }

  function fillForm() {
    var settings = LMS.Store.getSettings();
    els.name.value = settings.libraryName;
    els.loanPeriod.value = settings.loanPeriodDays;
    els.maxLoans.value = settings.maxLoansPerStudent;
    els.librarianName.value = settings.librarianName;
    els.librarianEmail.value = settings.librarianEmail;
    populateStudents(settings.demoStudentId);
  }

  function clearErrors() {
    els.form.querySelectorAll(".is-invalid").forEach(function (input) { input.classList.remove("is-invalid"); });
    els.form.querySelectorAll(".field-error").forEach(function (node) { node.classList.remove("show"); node.textContent = ""; });
  }

  function showErrors(errors) {
    clearErrors();
    var first = null;
    Object.keys(errors).forEach(function (field) {
      var input = els.form.querySelector('[name="' + field + '"]');
      var node = document.getElementById("err-" + field);
      if (input) {
        input.classList.add("is-invalid");
        if (!first) first = input;
      }
      if (node) {
        node.textContent = errors[field];
        node.classList.add("show");
      }
    });
    if (first) first.focus();
  }

  function renderSummary() {
    var settings = LMS.Store.getSettings();
    var user = LMS.Permissions.getUser();
    var books = LMS.Books.stats();
    var loans = LMS.Loans.stats();

    els.summary.innerHTML =
      '<div class="kv-list">' +
        '<div class="kv"><span>Library</span><span>' + E(settings.libraryName) + "</span></div>" +
        '<div class="kv"><span>Loan period</span><span>' + settings.loanPeriodDays + " days</span></div>" +
        '<div class="kv"><span>Borrowing limit</span><span>' + settings.maxLoansPerStudent + " books / student</span></div>" +
        '<div class="kv"><span>Active titles</span><span>' + books.titles + "</span></div>" +
        '<div class="kv"><span>Active loans</span><span>' + loans.active + "</span></div>" +
        '<div class="kv"><span>Signed in as</span><span>' + E(user.name) + " · " + E(user.roleLabel) + "</span></div>" +
      "</div>" +
      '<div class="notice info mt-3" style="font-size:11.6px"><i class="bi bi-info-circle"></i>' +
        "<div>Loan period changes apply to <strong>new checkouts only</strong>; existing due dates are preserved.</div></div>" +
      '<a class="btn btn-outline-soft w-100 mt-3" href="active-loans.html"><i class="bi bi-arrow-left-right"></i>Open circulation desk</a>';
  }

  function renderStorage() {
    var usage = LMS.Store.usage();
    var pct = Math.min(100, Math.round((usage.total / usage.limit) * 1000) / 10);
    els.storage.innerHTML =
      '<div class="flex-between mb-2"><span class="text-tiny text-muted-soft">Approximate usage</span>' +
        '<span class="text-tiny fw-800">' + (Math.round((usage.total / 1024) * 10) / 10) + " KB · " + pct + "%</span></div>" +
      '<div class="progress-thin mb-3"><span style="width:' + Math.max(2, pct) + '%"></span></div>' +
      '<div class="kv-list">' + usage.rows.map(function (row) {
        return '<div class="kv"><span><span class="code-pill">' + E(row.key) + "</span></span>" +
          "<span>" + (row.records || "—") + " records</span></div>";
      }).join("") + "</div>" +
      '<div class="d-flex flex-wrap gap-2 mt-3">' +
        '<button type="button" class="btn btn-sm btn-outline-soft" id="exportBackup"><i class="bi bi-download"></i>Export JSON backup</button>' +
        '<button type="button" class="btn btn-sm btn-danger-soft" id="resetDemoData"><i class="bi bi-arrow-counterclockwise"></i>Reset demo data</button>' +
      "</div>" +
      '<p class="text-tiny text-muted-soft mt-3 mb-0">Reset restores the original 20 books, 8 students and loan records. ' +
      "It cannot be undone, so export a backup first if you want to keep your changes.</p>";

    bindDataButtons();
  }

  function renderRolePanel() {
    var user = LMS.Permissions.getUser();
    var account = LMS.Auth.currentAccount();
    var student = LMS.Permissions.getStudentRecord();
    els.rolePanel.innerHTML =
      '<div class="d-flex align-items-center gap-3 mb-3">' +
        UI.avatar(user.name, { size: "lg", tone: user.role === "student" ? "teal" : "indigo" }) +
        '<div><div class="fw-800" style="font-size:13.4px">' + E(user.name) + "</div>" +
          '<div class="text-tiny text-muted-soft">' + E(user.title || user.roleLabel) + "</div>" +
          '<div class="text-tiny" style="color:var(--teal-600);font-weight:650">' + E(user.roleLabel) +
            (account ? " · " + E(account.username) : "") + "</div></div>" +
      "</div>" +
      '<div class="form-label">Default demo student</div>' +
      '<select class="form-select mb-2" id="demoStudentSwitch" aria-label="Default demo student">' +
        LMS.Store.getStudents().map(function (item) {
          var selected = (student && item.id === student.id) || (!student && item.id === LMS.Store.getSettings().demoStudentId);
          return '<option value="' + E(item.id) + '"' + (selected ? " selected" : "") + ">" +
            E(item.name) + " · " + E(item.studentId) + "</option>";
        }).join("") +
      "</select>" +
      '<div class="form-hint mb-3">The student account shown on the sign-in page\'s demo card. Any student can sign in with their own student ID.</div>' +
      '<button type="button" class="btn btn-sm btn-outline-soft w-100" id="signOutSettings"><i class="bi bi-box-arrow-right"></i>Sign out</button>' +
      '<div class="notice warning mt-3" style="font-size:11.4px"><i class="bi bi-exclamation-triangle"></i><div>' +
        "Demo authentication. Usernames, passwords and roles are checked in JavaScript against local sample accounts. " +
        "There is no server, hashed password store or production security boundary.</div></div>";

    var demoSwitch = document.getElementById("demoStudentSwitch");
    if (demoSwitch) {
      demoSwitch.addEventListener("change", function () {
        LMS.Store.saveSettings({ demoStudentId: demoSwitch.value });
        LMS.Toast.info("Default student changed", "The sign-in page's demo card now uses this account.");
        renderRolePanel();
        renderSummary();
        populateStudents(demoSwitch.value);
      });
    }
    var signOut = document.getElementById("signOutSettings");
    if (signOut) signOut.addEventListener("click", function () { LMS.Auth.signOut(); });
  }

  function save(event) {
    event.preventDefault();
    clearErrors();

    var check = LMS.Validation.validateSettings({
      libraryName: els.name.value,
      loanPeriodDays: els.loanPeriod.value,
      maxLoansPerStudent: els.maxLoans.value
    });

    if (!check.valid) {
      showErrors(check.errors);
      LMS.Toast.warning("Check the settings", "Please correct the highlighted values.");
      return;
    }

    try {
      LMS.Store.saveSettings({
        libraryName: check.data.libraryName,
        loanPeriodDays: check.data.loanPeriodDays,
        maxLoansPerStudent: check.data.maxLoansPerStudent,
        demoStudentId: els.demoStudent.value,
        librarianName: safeText(els.librarianName.value, "Ava Mitchell"),
        librarianEmail: safeText(els.librarianEmail.value, "ava.mitchell@athenaeum.edu")
      });
      LMS.Store.setSession({ studentId: els.demoStudent.value });
      LMS.Navigation.render();
      fillForm();
      renderSummary();
      renderStorage();
      renderRolePanel();
      LMS.Toast.success("Settings saved", "Library preferences were stored in this browser.");
    } catch (error) {
      LMS.Toast.error("Could not save settings", error.message);
    }
  }

  function safeText(value, fallback) {
    var text = LMS.Validation.trimText(value);
    return text || fallback;
  }

  function exportBackup() {
    try {
      var data = LMS.Store.exportData();
      Util.downloadFile(
        "athenaeum-backup-" + Util.todayISO() + ".json",
        JSON.stringify(data, null, 2),
        "application/json"
      );
      LMS.Toast.success("Backup exported", "A JSON snapshot of books, students, loans and settings was downloaded.");
    } catch (error) {
      LMS.Toast.error("Export failed", "The backup could not be generated in this browser.");
    }
  }

  function resetDemoData() {
    LMS.Confirm.ask({
      title: "Reset all demo data?",
      subtitle: "This cannot be undone",
      message: "Every book, student, loan and setting will be replaced with the original curated sample dataset.",
      note: "Export a JSON backup first if you want to keep any of your changes.",
      confirmText: "Reset everything",
      tone: "coral",
      icon: "bi-exclamation-octagon"
    }).then(function (confirmed) {
      if (!confirmed) return;
      try {
        LMS.Store.resetDemoData();
        LMS.Toast.success("Demo data restored", "Reloading the application with the original dataset…");
        window.setTimeout(function () { window.location.reload(); }, 700);
      } catch (error) {
        LMS.Toast.error("Reset failed", error.message);
      }
    });
  }

  function bindDataButtons() {
    var exportBtn = document.getElementById("exportBackup");
    if (exportBtn) exportBtn.addEventListener("click", exportBackup);
    var resetBtn = document.getElementById("resetDemoData");
    if (resetBtn) resetBtn.addEventListener("click", resetDemoData);
  }

  function bind() {
    if (bound) return;
    bound = true;
    els.form.addEventListener("submit", save);
    els.form.addEventListener("input", function (event) {
      if (event.target.classList.contains("is-invalid")) event.target.classList.remove("is-invalid");
    });
  }

  LMS.pages = LMS.pages || {};
  LMS.pages.settings = {
    init: function () {
      cacheEls();
      if (!els.form) return;
      if (!LMS.Permissions.isLibrarian()) {
        LMS.Navigation.renderRestricted();
        return;
      }
      fillForm();
      bind();
      renderSummary();
      renderStorage();
      renderRolePanel();
    }
  };
})(window.LMS = window.LMS || {});
