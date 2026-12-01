/* ==========================================================================
   signup.js — creates a librarian or student account, then signs in
   ========================================================================== */
(function (LMS) {
  "use strict";

  function init() {
    var form = document.getElementById("signupForm");
    if (!form) return;

    try {
      LMS.Store.init();
    } catch (error) {
      console.error("[Athenaeum] Storage initialisation failed:", error);
    }

    var name = document.getElementById("signupName");
    var username = document.getElementById("signupUsername");
    var password = document.getElementById("signupPassword");
    var confirm = document.getElementById("signupConfirm");
    var submit = document.getElementById("signupSubmit");
    var roleTabs = document.getElementById("roleTabs");
    var errorBox = document.getElementById("signupError");
    var errorText = document.getElementById("signupErrorText");
    var studentNote = document.getElementById("studentNote");
    var fields = { name: name, username: username, password: password, confirm: confirm };

    function roleValue() {
      var checked = form.querySelector('input[name="role"]:checked');
      return checked ? checked.value : "librarian";
    }

    function syncRoleUI() {
      var student = roleValue() === "student";
      username.placeholder = student ? "aarav.sharma" : "jordan.lee";
      studentNote.hidden = !student;
    }

    function clearError() {
      errorBox.hidden = true;
      errorText.textContent = "";
      roleTabs.classList.remove("is-invalid");
      Object.keys(fields).forEach(function (key) { fields[key].classList.remove("is-invalid"); });
    }

    function showError(message, field) {
      errorText.textContent = message;
      errorBox.hidden = false;

      if (field === "role") {
        roleTabs.classList.add("is-invalid");
      } else if (fields[field]) {
        fields[field].classList.add("is-invalid");
        fields[field].focus();
      }
    }

    function bindToggle(buttonId, input, label) {
      var button = document.getElementById(buttonId);
      if (!button) return;
      button.addEventListener("click", function () {
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.innerHTML = '<i class="bi ' + (show ? "bi-eye-slash" : "bi-eye") + '" aria-hidden="true"></i>';
        button.setAttribute("aria-pressed", show ? "true" : "false");
        button.setAttribute("aria-label", (show ? "Hide " : "Show ") + label);
        input.focus();
      });
    }

    bindToggle("passwordToggle", password, "password");
    bindToggle("confirmToggle", confirm, "confirmation password");

    form.addEventListener("input", clearError);
    form.addEventListener("change", function (event) {
      if (event.target.name === "role") {
        clearError();
        syncRoleUI();
      }
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearError();
      submit.disabled = true;

      try {
        var account = LMS.Auth.signUp({
          name: name.value,
          username: username.value,
          password: password.value,
          confirm: confirm.value,
          role: roleValue()
        });

        LMS.Auth.signIn(account.username, password.value, account.role);
        if (!LMS.Auth.isSignedIn()) {
          throw new Error("Your browser blocked local storage, so the account could not be used. Allow site data and try again.");
        }

        try {
          sessionStorage.setItem("lms:roleFlash", account.role);
        } catch (error) { /* sessionStorage may be blocked; the sign-in still works */ }

        window.location.href = LMS.Auth.pageHref(LMS.Auth.homeFor(account.role));
      } catch (error) {
        showError(error.message || "The account could not be created. Please try again.", error.field);
        submit.disabled = false;
      }
    });

    var preset = new URLSearchParams(window.location.search).get("role");
    if (preset === "student" || preset === "librarian") {
      var input = form.querySelector('input[name="role"][value="' + preset + '"]');
      if (input) input.checked = true;
    }
    syncRoleUI();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window.LMS = window.LMS || {});
