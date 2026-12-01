/* ==========================================================================
   notifications.js — toasts + promise-based confirmation modal
   ========================================================================== */
(function (LMS) {
  "use strict";

  var ICONS = {
    success: "bi-check2-circle",
    error: "bi-x-octagon",
    warning: "bi-exclamation-triangle",
    info: "bi-info-circle"
  };

  var TITLES = {
    success: "Success",
    error: "Something went wrong",
    warning: "Please review",
    info: "Heads up"
  };

  var stack = null;

  function ensureStack() {
    if (stack && document.body.contains(stack)) return stack;
    stack = document.createElement("div");
    stack.className = "toast-stack";
    stack.setAttribute("role", "status");
    stack.setAttribute("aria-live", "polite");
    stack.id = "toastStack";
    document.body.appendChild(stack);
    return stack;
  }

  function show(type, title, message, options) {
    options = options || {};
    var host = ensureStack();
    var item = document.createElement("div");
    item.className = "toast-item " + type;
    item.innerHTML =
      '<div class="t-ico"><i class="bi ' + ICONS[type] + '"></i></div>' +
      '<div class="t-body">' +
        '<div class="t-title">' + LMS.Util.escape(title || TITLES[type]) + "</div>" +
        (message ? '<div class="t-msg">' + LMS.Util.escape(message) + "</div>" : "") +
      "</div>" +
      '<button type="button" class="t-close" aria-label="Dismiss notification"><i class="bi bi-x-lg"></i></button>';

    host.appendChild(item);

    var dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      item.classList.add("leaving");
      setTimeout(function () {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 260);
    }

    item.querySelector(".t-close").addEventListener("click", dismiss);
    var timeout = options.duration || (type === "error" ? 6500 : 4600);
    setTimeout(dismiss, timeout);
    return item;
  }

  var Toast = {
    show: function (title, message, type, options) {
      return show(type || "info", title, message, options);
    },
    success: function (title, message, options) {
      return show("success", title, message, options);
    },
    error: function (title, message, options) {
      return show("error", title, message, options);
    },
    warning: function (title, message, options) {
      return show("warning", title, message, options);
    },
    info: function (title, message, options) {
      return show("info", title, message, options);
    }
  };

  /**
   * Confirmation modal. Resolves true only when the user confirms.
   * opts: { title, message, summary (HTML), confirmText, cancelText,
   *         tone: 'coral' | 'teal' | 'amber', icon, note }
   */
  function confirm(opts) {
    opts = opts || {};

    if (!window.bootstrap || !window.bootstrap.Modal) {
      return Promise.resolve(window.confirm(opts.title + "\n\n" + (opts.message || "")));
    }

    var tone = opts.tone || "coral";
    var icon = opts.icon || (tone === "coral" ? "bi-exclamation-triangle" : "bi-question-circle");

    var modalEl = document.createElement("div");
    modalEl.className = "modal fade";
    modalEl.tabIndex = -1;
    modalEl.setAttribute("aria-hidden", "true");
    modalEl.innerHTML =
      '<div class="modal-dialog modal-dialog-centered">' +
        '<div class="modal-content">' +
          '<div class="modal-header">' +
            '<div class="modal-ico ' + tone + '"><i class="bi ' + icon + '"></i></div>' +
            '<div>' +
              '<div class="modal-title">' + LMS.Util.escape(opts.title || "Are you sure?") + "</div>" +
              (opts.subtitle ? '<div class="modal-sub">' + LMS.Util.escape(opts.subtitle) + "</div>" : "") +
            "</div>" +
            '<button type="button" class="btn-close ms-auto" data-bs-dismiss="modal" aria-label="Close"></button>' +
          "</div>" +
          '<div class="modal-body">' +
            (opts.message ? '<p style="font-size:13.2px;color:var(--ink-soft);margin-bottom:14px">' + opts.message + "</p>" : "") +
            (opts.summary || "") +
            (opts.note ? '<div class="notice info mt-3"><i class="bi bi-info-circle"></i><div>' + opts.note + "</div></div>" : "") +
          "</div>" +
          '<div class="modal-footer">' +
            '<button type="button" class="btn btn-outline-soft" data-bs-dismiss="modal">' +
              LMS.Util.escape(opts.cancelText || "Cancel") +
            "</button>" +
            '<button type="button" class="btn ' + (tone === "coral" ? "btn-danger-soft" : "btn-brand") + '" data-confirm>' +
              LMS.Util.escape(opts.confirmText || "Confirm") +
            "</button>" +
          "</div>" +
        "</div>" +
      "</div>";

    document.body.appendChild(modalEl);
    var instance = window.bootstrap.Modal.getOrCreateInstance(modalEl, { backdrop: true, keyboard: true });

    return new Promise(function (resolve) {
      var settled = false;

      function settle(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }

      modalEl.querySelector("[data-confirm]").addEventListener("click", function () {
        settle(true);
        instance.hide();
      });

      modalEl.addEventListener("hidden.bs.modal", function () {
        settle(false);
        if (modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
      });

      instance.show();
      modalEl.addEventListener("shown.bs.modal", function () {
        var focusTarget = modalEl.querySelector("[data-confirm]");
        if (focusTarget) focusTarget.focus();
      }, { once: true });
    });
  }

  LMS.Toast = Toast;
  LMS.Confirm = { ask: confirm };
})(window.LMS = window.LMS || {});
