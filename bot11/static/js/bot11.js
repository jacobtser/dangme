/* ==========================================================================
   BOT11 — shared frontend runtime
   Vanilla JS + a tiny Bootstrap-Modal compatibility shim so the existing
   app scripts (app_main.js etc.) and legacy inline handlers keep working
   without loading the Bootstrap bundle. Backend untouched.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------------- *
   * 1. Bootstrap-compatible Modal shim
   *    Provides window.bootstrap.Modal(el) with .show()/.hide()/.toggle()
   *    and dispatches show.bs.modal / hide.bs.modal / shown / hidden events.
   * ---------------------------------------------------------------------- */
  function findModal(el) {
    return el && el.closest ? el.closest(".modal, .b11-modal") : null;
  }

  class Modal {
    constructor(el, options) {
      if (typeof el === "string") el = document.getElementById(el);
      if (!el) throw new Error("Modal element not found");
      this.el = el;
      this.options = options || {};
      this._isStatic = el.getAttribute("data-bs-backdrop") === "static";
      el.__b11modal = this;
      if (!el.classList.contains("b11-modal")) el.classList.add("b11-modal");
    }
    get isShown() {
      return this.el.classList.contains("show");
    }
    show() {
      if (this.isShown) return;
      const ev = new CustomEvent("show.bs.modal", { bubbles: true, cancelable: true });
      if (!this.el.dispatchEvent(ev)) return;
      this.el.style.display = "block";
      document.body.classList.add("b11-modal-open");
      requestAnimationFrame(() => this.el.classList.add("show"));
      this.el.dispatchEvent(new Event("shown.bs.modal", { bubbles: true }));
    }
    hide() {
      if (!this.isShown && this.el.style.display !== "block") return;
      const ev = new CustomEvent("hide.bs.modal", { bubbles: true, cancelable: true });
      if (!this.el.dispatchEvent(ev)) return; /* cancelled (e.g. terms not accepted) */
      this.el.classList.remove("show");
      const finish = () => {
        this.el.style.display = "none";
        if (!document.querySelector(".modal.show, .b11-modal.show")) {
          document.body.classList.remove("b11-modal-open");
        }
        this.el.dispatchEvent(new Event("hidden.bs.modal", { bubbles: true }));
      };
      const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      reduce ? finish() : setTimeout(finish, 220);
    }
    toggle() {
      this.isShown ? this.hide() : this.show();
    }
    static getInstance(el) {
      return (el && el.__b11modal) || new Modal(el);
    }
  }

  window.bootstrap = window.bootstrap || {};
  window.bootstrap.Modal = Modal;
  window.Bot11Modal = Modal;

  /* dismiss buttons + backdrop click + ESC */
  document.addEventListener("click", function (e) {
    const dismiss = e.target.closest("[data-bs-dismiss='modal']");
    if (dismiss) {
      const m = findModal(dismiss);
      if (m && m.__b11modal) m.__b11modal.hide();
      return;
    }
    if (e.target.classList && e.target.classList.contains("b11-modal")) {
      const m = e.target.__b11modal;
      if (m && !m._isStatic) m.hide();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    const open = document.querySelector(".b11-modal.show");
    if (open && open.__b11modal && !open.__b11modal._isStatic) open.__b11modal.hide();
  });

  /* ---------------------------------------------------------------------- *
   * 2. Page loader
   * ---------------------------------------------------------------------- */
  function hideLoader() {
    const el = document.getElementById("pageLoader");
    if (!el || el.classList.contains("hidden")) return;
    el.classList.add("hidden");
    setTimeout(function () {
      el.style.display = "none";
    }, 600);
  }
  window.b11HideLoader = hideLoader;

  window.addEventListener("load", function () {
    setTimeout(hideLoader, 300);
  });
  setTimeout(hideLoader, 4000); /* safety fallback */

  /* ---------------------------------------------------------------------- *
   * 3. Toast helper (only defines a global if the page hasn't)
   * ---------------------------------------------------------------------- */
  window.b11Toast = function (message, type, duration) {
    type = type || "info";
    duration = duration || 3200;
    const container =
      document.getElementById("toastContainer") || (function () {
        const c = document.createElement("div");
        c.id = "toastContainer";
        c.className = "toast-container";
        document.body.appendChild(c);
        return c;
      })();
    const icons = {
      success: '<i class="fas fa-check-circle"></i>',
      error: '<i class="fas fa-times-circle"></i>',
      warning: '<i class="fas fa-exclamation-triangle"></i>',
      info: '<i class="fas fa-info-circle"></i>',
    };
    const toast = document.createElement("div");
    toast.className = "toast-notification " + type;
    toast.setAttribute("role", "status");
    toast.innerHTML =
      '<span class="toast-icon">' + (icons[type] || icons.info) + "</span>" +
      '<span class="toast-message">' + message + "</span>" +
      '<button class="toast-close" aria-label="Close">&times;</button>';
    toast.querySelector(".toast-close").addEventListener("click", function () {
      toast.remove();
    });
    container.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(50px)";
      setTimeout(function () {
        toast.remove();
      }, 300);
    }, duration);
  };
  if (typeof window.showToast !== "function") {
    window.showToast = window.b11Toast;
  }

  /* ---------------------------------------------------------------------- *
   * 4. Scroll reveal
   * ---------------------------------------------------------------------- */
  function initReveal() {
    const items = document.querySelectorAll(".b11-reveal");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (i) {
        i.classList.add("is-visible");
      });
      return;
    }
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach(function (i) {
      io.observe(i);
    });
  }

  /* ---------------------------------------------------------------------- *
   * 5. Service worker + misc
   * ---------------------------------------------------------------------- */
  function registerSW() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    }
  }
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", registerSW);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initReveal();
    /* auto-dismiss flash messages */
    document.querySelectorAll("[data-flash-auto]").forEach(function (el) {
      setTimeout(function () {
        el.style.transition = "opacity .4s ease, transform .4s ease";
        el.style.opacity = "0";
        el.style.transform = "translateY(-8px)";
        setTimeout(function () {
          el.remove();
        }, 400);
      }, 4000);
    });
    /* generic flash close */
    document.querySelectorAll(".flash-close").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const parent = btn.closest(".flash-message, .alert");
        if (parent) parent.remove();
      });
    });
  });
})();
