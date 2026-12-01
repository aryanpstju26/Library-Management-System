/* ==========================================================================
   login.js — sign-in form controller (username, password and role check)
   ========================================================================== */
(function (LMS) {
  "use strict";

  var E = LMS.Util.escape;

  function init() {
    var form = document.getElementById("loginForm");
    if (!form) return;

    try {
      LMS.Store.init();
    } catch (error) {
      console.error("[Athenaeum] Storage initialisation failed:", error);
    }

    var username = document.getElementById("loginUsername");
    var password = document.getElementById("loginPassword");
    var submit = document.getElementById("loginSubmit");
    var roleTabs = document.getElementById("roleTabs");
    var errorBox = document.getElementById("loginError");
    var errorText = document.getElementById("loginErrorText");
    var sessionBox = document.getElementById("loginSession");
    var toggle = document.getElementById("passwordToggle");
    var demoHost = document.getElementById("demoAccounts");
    var params = new URLSearchParams(window.location.search);
    var next = params.get("next") || "";
    var accounts = LMS.Auth.demoCredentials();

    function roleValue() {
      var checked = form.querySelector('input[name="role"]:checked');
      return checked ? checked.value : "librarian";
    }

    function syncRoleHint() {
      var demoStudent = null;
      accounts.forEach(function (item) {
        if (item.role === "student") demoStudent = item;
      });
      var studentHint = demoStudent ? demoStudent.username + " or student ID" : "STU-1001 or student email";
      username.placeholder = roleValue() === "student" ? studentHint : "ava.mitchell";
    }

    function clearError() {
      errorBox.hidden = true;
      errorText.textContent = "";
      username.classList.remove("is-invalid");
      password.classList.remove("is-invalid");
      roleTabs.classList.remove("is-invalid");
    }

    function showError(message, field) {
      errorText.textContent = message;
      errorBox.hidden = false;

      if (field === "username") username.classList.add("is-invalid");
      if (field === "password") password.classList.add("is-invalid");
      if (field === "role") roleTabs.classList.add("is-invalid");

      if (field === "username" || field === "password") {
        form.querySelector('[name="' + field + '"]').focus();
      }
    }

    function setRole(role) {
      var input = form.querySelector('input[name="role"][value="' + role + '"]');
      if (input) input.checked = true;
      syncRoleHint();
    }

    function fillDemo(role) {
      var account = null;
      accounts.forEach(function (item) {
        if (item.role === role) account = item;
      });
      if (!account) return;

      setRole(account.role);
      username.value = account.username;
      password.value = account.password;
      clearError();
      submit.focus();
    }

    function renderDemoAccounts() {
      demoHost.innerHTML = accounts.map(function (account) {
        var icon = account.role === "student" ? "bi-mortarboard" : "bi-person-badge";
        return '<article class="demo-account">' +
          '<span class="da-ico ' + account.role + '"><i class="bi ' + icon + '" aria-hidden="true"></i></span>' +
          '<div class="da-body">' +
            '<span class="da-title">' + E(account.roleLabel) + " · " + E(account.name) + "</span>" +
            '<span class="da-creds"><code>' + E(account.username) + "</code><span>/</span><code>" + E(account.password) + "</code></span>" +
            '<span class="da-note">' + E(account.note) + "</span>" +
          "</div>" +
          '<button type="button" class="da-use" data-demo-role="' + account.role + '">Use</button>' +
        "</article>";
      }).join("");
    }

    function renderSession() {
      var account = LMS.Auth.currentAccount();
      if (!account) return;

      sessionBox.hidden = false;
      sessionBox.innerHTML =
        '<i class="bi bi-person-check" aria-hidden="true"></i>' +
        "<div><strong>Already signed in as " + E(account.name) + "</strong>" +
          "<span>" + E(account.roleLabel) + " · " + E(account.username) + " — signing in again replaces this session.</span>" +
        "</div>" +
        '<div class="ls-actions">' +
          '<a class="btn btn-sm btn-outline-soft" href="' + E(LMS.Auth.pageHref(LMS.Auth.homeFor(account.role))) + '">Continue</a>' +
          '<button class="btn btn-sm btn-outline-soft" type="button" data-login-signout>Sign out</button>' +
        "</div>";
    }

    renderDemoAccounts();
    renderSession();
    syncRoleHint();

    var preset = params.get("role");
    if (preset === "student" || preset === "librarian") setRole(preset);

    form.addEventListener("input", clearError);
    form.addEventListener("change", function (event) {
      if (event.target.name === "role") {
        clearError();
        syncRoleHint();
      }
    });

    document.addEventListener("click", function (event) {
      var demoBtn = event.target.closest("[data-demo-role]");
      if (demoBtn) {
        fillDemo(demoBtn.getAttribute("data-demo-role"));
        return;
      }

      if (event.target.closest("[data-login-signout]")) {
        LMS.Auth.signOut();
      }
    });

    toggle.addEventListener("click", function () {
      var show = password.type === "password";
      password.type = show ? "text" : "password";
      toggle.innerHTML = '<i class="bi ' + (show ? "bi-eye-slash" : "bi-eye") + '" aria-hidden="true"></i>';
      toggle.setAttribute("aria-pressed", show ? "true" : "false");
      toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
      password.focus();
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearError();
      submit.disabled = true;

      try {
        var account = LMS.Auth.signIn(username.value, password.value, roleValue());
        if (!LMS.Auth.isSignedIn()) {
          throw new Error("Your browser blocked local storage, so the session could not be saved. Allow site data and try again.");
        }

        try {
          sessionStorage.setItem("lms:roleFlash", account.role);
        } catch (error) { /* sessionStorage may be blocked; the sign-in still works */ }

        window.location.href = LMS.Auth.pageHref(LMS.Auth.safeNext(next, account.role));
      } catch (error) {
        showError(error.message || "Sign-in failed. Please try again.", error.field);
        submit.disabled = false;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window.LMS = window.LMS || {});
