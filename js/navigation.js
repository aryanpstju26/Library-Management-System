/* ==========================================================================
   navigation.js — application shell: sidebar, topbar, alerts, account menu
   ========================================================================== */
(function (LMS) {
  "use strict";

  var Util = LMS.Util;
  var E = Util.escape;

  var NAV = [
    {
      group: "Overview",
      items: [
        { page: "dashboard", label: "Dashboard", icon: "bi-grid-1x2" }
      ]
    },
    {
      group: "Collection",
      items: [
        { page: "catalogue", label: "Book Catalogue", icon: "bi-collection" },
        { page: "inventory", label: "Inventory", icon: "bi-box-seam" }
      ]
    },
    {
      group: "Circulation",
      items: [
        { page: "checkout", label: "Checkout Book", icon: "bi-bag-check" },
        { page: "active-loans", label: "Active Loans", icon: "bi-arrow-left-right", badge: "overdue" },
        { page: "loan-history", label: "Loan History", icon: "bi-clock-history" }
      ]
    },
    {
      group: "Personal",
      items: [
        { page: "my-books", label: "My Borrowed Books", icon: "bi-bookmark-heart" }
      ]
    },
    {
      group: "System",
      items: [
        { page: "settings", label: "Settings", icon: "bi-sliders2" }
      ]
    }
  ];

  var PAGE_META = {
    dashboard: { title: "Dashboard", group: "Overview" },
    catalogue: { title: "Book Catalogue", group: "Collection" },
    inventory: { title: "Inventory Management", group: "Collection" },
    checkout: { title: "Checkout Book", group: "Circulation" },
    "active-loans": { title: "Active Loans", group: "Circulation" },
    "loan-history": { title: "Loan History", group: "Circulation" },
    "my-books": { title: "My Borrowed Books", group: "Personal" },
    settings: { title: "Settings", group: "System" }
  };

  var bound = false;

  function currentPage() {
    return document.body.dataset.page || "dashboard";
  }

  function pageMeta(page) {
    return PAGE_META[page] || { title: "Athenaeum", group: "Library" };
  }

  function navBadgeValue(kind) {
    if (kind !== "overdue") return 0;
    return LMS.Loans.active().filter(function (loan) { return LMS.Loans.isOverdue(loan); }).length;
  }

  function renderSidebar() {
    var host = document.getElementById("sidebar");
    if (!host) return;

    var user = LMS.Permissions.getUser();
    var settings = LMS.Store.getSettings();
    var page = currentPage();

    var groupsHTML = NAV.map(function (group) {
      var items = group.items.filter(function (item) { return LMS.Permissions.canAccessPage(item.page); });
      if (!items.length) return "";
      return '<div class="nav-group">' +
        '<div class="nav-group-title">' + E(group.group) + "</div>" +
        items.map(function (item) {
          var count = item.badge ? navBadgeValue(item.badge) : 0;
          var badge = count > 0
            ? '<span class="nav-badge">' + (count > 9 ? "9+" : count) + ' <span class="sr-only">overdue</span></span>'
            : "";
          var active = item.page === page ? " active" : "";
          var current = item.page === page ? ' aria-current="page"' : "";
          return '<a class="nav-link' + active + '" href="' + item.page + '.html"' + current + ">" +
            '<i class="bi ' + item.icon + '" aria-hidden="true"></i>' +
            "<span>" + E(item.label) + "</span>" +
            badge +
          "</a>";
        }).join("") +
      "</div>";
    }).join("");

    host.innerHTML =
      '<div class="sidebar-brand">' +
        '<div class="brand-mark"><i class="bi bi-book-half" aria-hidden="true"></i></div>' +
        '<div class="brand-text">' +
          '<div class="brand-name">' + E(settings.libraryName || "Athenaeum") + "</div>" +
          '<div class="brand-sub">Library OS</div>' +
        "</div>" +
      "</div>" +
      '<div class="sidebar-sep"></div>' +
      groupsHTML +
      '<div class="sidebar-foot">' +
        '<div class="sidebar-note">' +
          '<strong><span class="dot-live"></span>Demo sign-in</strong>' +
          "Data is stored only in this browser. Credentials and roles are checked in JavaScript against sample accounts." +
        "</div>" +
        '<div class="sidebar-user">' +
          LMS.UI.avatar(user.name, { tone: user.role === "student" ? "teal" : "indigo" }) +
          '<div class="meta">' +
            '<div class="name">' + E(user.name) + "</div>" +
            '<div class="role">' + E(user.roleLabel) + "</div>" +
          "</div>" +
        "</div>" +
      "</div>";
  }

  function notificationData() {
    var user = LMS.Permissions.getUser();
    var isStudent = user.role === "student";
    var active = LMS.Loans.active().filter(function (loan) {
      return isStudent ? loan.studentId === user.id : true;
    });

    var overdue = active.filter(function (loan) { return LMS.Loans.isOverdue(loan); });
    var dueSoon = active.filter(function (loan) { return LMS.Loans.statusOf(loan) === "due-soon"; });

    return { overdue: overdue, dueSoon: dueSoon, isStudent: isStudent };
  }

  function notificationDropdown() {
    var data = notificationData();
    var total = data.overdue.length + data.dueSoon.length;
    var items = [];

    data.overdue.slice(0, 3).forEach(function (loan) {
      var student = LMS.Students.get(loan.studentId);
      items.push(
        '<a class="notif-item" href="' + (data.isStudent ? "my-books" : "active-loans") + '.html">' +
          '<span class="n-ico"><i class="bi bi-exclamation-triangle"></i></span>' +
          '<span class="n-body">' +
            '<span class="n-title">Overdue: ' + E(loan.bookTitle || "") + "</span>" +
            '<span class="n-sub">' + E(data.isStudent ? "Return it as soon as possible" : (student ? student.name : "Student") + " · " + LMS.Loans.daysOverdue(loan) + " days late") + "</span>" +
          "</span>" +
        "</a>"
      );
    });

    data.dueSoon.slice(0, 3).forEach(function (loan) {
      items.push(
        '<a class="notif-item" href="' + (data.isStudent ? "my-books" : "active-loans") + '.html">' +
          '<span class="n-ico amber"><i class="bi bi-clock"></i></span>' +
          '<span class="n-body">' +
            '<span class="n-title">Due soon: ' + E(loan.bookTitle || "") + "</span>" +
            '<span class="n-sub">' + E(Util.fmtDate(loan.dueDate) + " · " + LMS.UI.dueLabel(loan)) + "</span>" +
          "</span>" +
        "</a>"
      );
    });

    if (!items.length) {
      items.push(
        '<div class="notif-item">' +
          '<span class="n-ico teal"><i class="bi bi-check2-circle"></i></span>' +
          '<span class="n-body"><span class="n-title">All clear</span>' +
          '<span class="n-sub">No overdue or due-soon loans right now.</span></span>' +
        "</div>"
      );
    }

    return '<div class="dropdown">' +
      '<button class="icon-btn" type="button" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false" aria-label="Notifications">' +
        '<i class="bi bi-bell"></i>' +
        (total > 0 ? '<span class="notif-dot">' + (total > 9 ? "9+" : total) + "</span>" : "") +
      "</button>" +
      '<div class="dropdown-menu dropdown-menu-end notif-menu">' +
        '<div class="notif-head"><strong>Notifications</strong><span>' + total + " pending</span></div>" +
        '<div class="notif-list">' + items.join("") + "</div>" +
        '<div class="notif-foot"><a href="' + (data.isStudent ? "my-books" : "active-loans") + '.html">' +
          (data.isStudent ? "View my borrowed books" : "Open circulation desk") +
          ' <i class="bi bi-arrow-right"></i></a></div>' +
      "</div>" +
    "</div>";
  }

  function profileMenu(user) {
    return '<div class="dropdown">' +
      '<button class="profile-chip" type="button" data-bs-toggle="dropdown" aria-expanded="false">' +
        LMS.UI.avatar(user.name, { tone: user.role === "student" ? "teal" : "indigo" }) +
        '<span class="p-meta"><span class="p-name">' + E(user.name) + '</span><span class="p-role">' + E(user.roleLabel) + "</span></span>" +
        '<i class="bi bi-chevron-down" style="font-size:10px;color:var(--muted-light)"></i>' +
      "</button>" +
      '<ul class="dropdown-menu dropdown-menu-end">' +
        '<li><h6 class="dropdown-header">Signed in as</h6></li>' +
        '<li><span class="dropdown-item-text" style="font-size:11.6px;line-height:1.45">' +
          "<strong>" + E(user.name) + "</strong><br>" +
          '<span style="color:var(--muted)">' + E(user.email || "") + "</span><br>" +
          '<span style="color:var(--teal-600);font-weight:650">' + E(user.title || user.roleLabel) + "</span><br>" +
          '<span style="color:var(--muted-light)">Username: ' + E((LMS.Auth.currentAccount() || {}).username || "—") + "</span>" +
        "</span></li>" +
        '<li><hr class="dropdown-divider"></li>' +
        (user.role === "student"
          ? '<li><a class="dropdown-item" href="my-books.html"><i class="bi bi-bookmark-heart"></i>My borrowed books</a></li>'
          : '<li><a class="dropdown-item" href="active-loans.html"><i class="bi bi-arrow-left-right"></i>Circulation desk</a></li>' +
            '<li><a class="dropdown-item" href="settings.html"><i class="bi bi-sliders2"></i>Library settings</a></li>') +
        '<li><button class="dropdown-item" type="button" data-signout>' +
          '<i class="bi bi-box-arrow-right"></i>Sign out</button></li>' +
      "</ul>" +
    "</div>";
  }

  function renderTopbar() {
    var host = document.getElementById("topbar");
    if (!host) return;

    var user = LMS.Permissions.getUser();
    var page = currentPage();
    var meta = pageMeta(page);
    var settings = LMS.Store.getSettings();
    var query = document.body.dataset.page === "catalogue" ? Util.escape(LMS.UI.queryParam("q")) : "";

    host.innerHTML =
      '<div class="topbar-left">' +
        '<button class="icon-btn d-lg-none" type="button" id="menuToggle" aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false">' +
          '<i class="bi bi-list"></i>' +
        "</button>" +
        "<div>" +
          '<div class="topbar-crumb">' + E(settings.libraryName || "Athenaeum") + " · " + E(meta.group) + "</div>" +
          '<div class="topbar-title">' + E(meta.title) + "<small>" + E(Util.fmtDate(Util.todayISO(), { withWeekday: true })) + "</small></div>" +
        "</div>" +
      "</div>" +
      '<div class="topbar-right">' +
        '<div class="global-search">' +
          '<i class="bi bi-search" aria-hidden="true"></i>' +
          '<label class="sr-only" for="globalSearchInput">Search the library</label>' +
          '<input id="globalSearchInput" type="search" placeholder="Search books, authors, ISBN…" autocomplete="off" value="' + query + '">' +
          '<kbd>⌘K</kbd>' +
        "</div>" +
        '<button class="icon-btn d-lg-none" type="button" id="mobileSearchToggle" aria-label="Toggle search"><i class="bi bi-search"></i></button>' +
        notificationDropdown() +
        profileMenu(user) +
      "</div>";

    var existingSearch = document.getElementById("mobileSearchRow");
    if (existingSearch) existingSearch.remove();

    host.insertAdjacentHTML("afterend",
      '<div class="mobile-search" id="mobileSearchRow">' +
        '<div class="global-search">' +
          '<i class="bi bi-search"></i>' +
          '<input id="mobileSearchInput" type="search" placeholder="Search books, authors, ISBN…" autocomplete="off">' +
        "</div>" +
      "</div>"
    );

    document.title = meta.title + " · " + (settings.libraryName || "Athenaeum");
  }

  function openSidebar(open) {
    var sidebar = document.getElementById("sidebar");
    var backdrop = document.getElementById("sidebarBackdrop");
    var toggle = document.getElementById("menuToggle");
    if (!sidebar) return;
    sidebar.classList.toggle("open", !!open);
    if (backdrop) backdrop.classList.toggle("show", !!open);
    if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open && window.innerWidth < 992 ? "hidden" : "";
  }

  function ensureBackdrop() {
    if (document.getElementById("sidebarBackdrop")) return;
    var backdrop = document.createElement("div");
    backdrop.className = "sidebar-backdrop";
    backdrop.id = "sidebarBackdrop";
    backdrop.setAttribute("aria-hidden", "true");
    document.body.appendChild(backdrop);
  }

  function goToSearch(term) {
    var query = String(term || "").trim();
    var page = currentPage();
    if (page === "catalogue") {
      var input = document.getElementById("catalogueSearch");
      if (input) {
        input.value = query;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }
    window.location.href = "catalogue.html" + (query ? "?q=" + encodeURIComponent(query) : "");
  }

  function bindGlobal() {
    if (bound) return;
    bound = true;

    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-signout]")) {
        event.preventDefault();
        LMS.Auth.signOut();
        return;
      }

      if (event.target.closest("#menuToggle")) {
        var isOpen = document.getElementById("sidebar").classList.contains("open");
        openSidebar(!isOpen);
        return;
      }

      if (event.target.closest("#sidebarBackdrop")) {
        openSidebar(false);
        return;
      }

      if (event.target.closest("#mobileSearchToggle")) {
        var row = document.getElementById("mobileSearchRow");
        if (row) {
          row.classList.toggle("show");
          if (row.classList.contains("show")) {
            var input = document.getElementById("mobileSearchInput");
            if (input) input.focus();
          }
        }
        return;
      }

      var navLink = event.target.closest("#sidebar .nav-link");
      if (navLink && window.innerWidth < 992) openSidebar(false);
    });

    document.addEventListener("keydown", function (event) {
      var isSearch = event.target && event.target.matches && event.target.matches("#globalSearchInput, #mobileSearchInput");
      if (event.key === "Enter" && isSearch) {
        event.preventDefault();
        goToSearch(event.target.value);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && String(event.key).toLowerCase() === "k") {
        event.preventDefault();
        var input = document.getElementById("globalSearchInput") || document.getElementById("mobileSearchInput");
        if (input) {
          if (window.innerWidth < 992) {
            var row = document.getElementById("mobileSearchRow");
            if (row) row.classList.add("show");
            var mobile = document.getElementById("mobileSearchInput");
            if (mobile) mobile.focus();
          } else {
            input.focus();
            input.select();
          }
        }
        return;
      }
      if (event.key === "Escape") {
        openSidebar(false);
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth >= 992) openSidebar(false);
    });
  }

  function renderRestricted() {
    var content = document.getElementById("content");
    if (!content) return;
    var user = LMS.Permissions.getUser();
    content.innerHTML =
      '<div class="restricted">' +
        '<div class="lock"><i class="bi bi-shield-lock"></i></div>' +
        "<h2>Librarian access required</h2>" +
        "<p>You are browsing as <strong>" + E(user.name) + "</strong> (student). This area is restricted to library staff — " +
          "students cannot manage inventory, check books in or out, or view other students' borrowing records.</p>" +
        '<div class="d-flex flex-wrap gap-2 justify-content-center">' +
          '<a href="catalogue.html" class="btn btn-brand"><i class="bi bi-collection"></i>Browse catalogue</a>' +
          '<a href="my-books.html" class="btn btn-outline-soft"><i class="bi bi-bookmark-heart"></i>My borrowed books</a>' +
          '<a class="btn btn-soft" href="' + E(LMS.Auth.loginPath()) + '?role=librarian"><i class="bi bi-box-arrow-in-right"></i>Sign in as librarian</a>' +
        "</div>" +
        '<div class="notice info mt-4 text-start"><i class="bi bi-info-circle"></i>' +
          "<div><strong>This block is enforced in JavaScript.</strong> The page module never initialises, and each data mutation also calls a permission guard — hiding buttons is not the only protection.</div>" +
        "</div>" +
      "</div>";
  }

  function flashRoleIfNeeded() {
    var flash = null;
    try {
      flash = sessionStorage.getItem("lms:roleFlash");
      if (flash) sessionStorage.removeItem("lms:roleFlash");
    } catch (error) { return; }
    if (!flash) return;
    var user = LMS.Permissions.getUser();
    LMS.Toast.show(
      flash === "student" ? "Student view enabled" : "Librarian view enabled",
      "Signed in as " + user.name + " · " + user.roleLabel + ". " +
        (flash === "student" ? "Only this student's records are visible." : "Full circulation access restored."),
      flash === "student" ? "info" : "success"
    );
  }

  var Navigation = {
    render: function () {
      ensureBackdrop();
      bindGlobal();
      renderSidebar();
      renderTopbar();
      openSidebar(false);
    },
    renderRestricted: renderRestricted,
    flashRoleIfNeeded: flashRoleIfNeeded
  };

  LMS.Navigation = Navigation;
})(window.LMS = window.LMS || {});
