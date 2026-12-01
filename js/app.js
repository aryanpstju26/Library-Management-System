/* ==========================================================================
   app.js — application bootstrap & page dispatcher
   ========================================================================== */
(function (LMS) {
  "use strict";

  function boot() {
    var page = document.body.dataset.page || "dashboard";

    // 1. Safe storage initialisation (seeds only on first run).
    try {
      LMS.Store.init();
    } catch (error) {
      console.error("[Athenaeum] Storage initialisation failed:", error);
      LMS.Toast.error("Storage unavailable", "The library could not be initialised. Check that localStorage is enabled.");
    }

    // 2. Every app page requires a valid signed-in session.
    if (!LMS.Auth) {
      console.error("[Athenaeum] auth.js is missing — cannot verify the session.");
      return;
    }
    if (!LMS.Auth.requireSignIn(page)) return;

    // 3. Repair inventory invariants before anything renders.
    try {
      LMS.Books.reconcile();
    } catch (error) {
      console.error("[Athenaeum] Inventory reconciliation failed:", error);
    }

    // 4. Shell (sidebar + topbar) is role aware.
    LMS.Navigation.render();

    // 5. Protected page access.
    if (!LMS.Permissions.canAccessPage(page)) {
      LMS.Navigation.renderRestricted();
      LMS.Navigation.flashRoleIfNeeded();
      return;
    }

    // 6. Initialise the page module.
    var module = LMS.pages && LMS.pages[page];
    if (module && typeof module.init === "function") {
      try {
        module.init();
      } catch (error) {
        console.error("[Athenaeum] Page initialisation failed:", error);
        var content = document.getElementById("content");
        if (content) {
          content.insertAdjacentHTML("afterbegin",
            '<div class="notice danger mb-3"><i class="bi bi-exclamation-octagon"></i>' +
              "<div><strong>This page could not be rendered.</strong> " +
              LMS.Util.escape(error.message || "Unknown error") +
              ". Try resetting the demo data from Settings.</div></div>");
        }
        LMS.Toast.error("Page error", error.message || "Something went wrong while rendering this page.");
      }
    }

    LMS.Navigation.flashRoleIfNeeded();
  }

  LMS.pages = LMS.pages || {};
  LMS.boot = boot;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.LMS = window.LMS || {});
