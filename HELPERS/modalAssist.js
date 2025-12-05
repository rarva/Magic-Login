// modalAssist.js
// Helpers for modals: inert polyfill loader, inert controller (ancestor-sibling traversal), and focus trap.
// Exposes `window.ModalAssist` with utilities: `loadInertPolyfill()`, `createInertController(overlayElement)`, `createFocusTrap(modalElement, opts)`.
(function () {
  function loadInertPolyfill() {
    return new Promise((resolve) => {
      try {
        if ('inert' in HTMLElement.prototype) return resolve();
      } catch (e) {}
      const existing = document.querySelector('script[data-name="wicg-inert-polyfill"]');
      if (existing) {
        if (existing.hasAttribute('data-loaded')) return resolve();
        existing.addEventListener('load', () => { existing.setAttribute('data-loaded', '1'); resolve(); });
        existing.addEventListener('error', () => resolve());
        return;
      }
      const s = document.createElement('script');
      s.setAttribute('data-name', 'wicg-inert-polyfill');
      s.src = 'https://unpkg.com/wicg-inert@3/dist/inert.min.js';
      s.async = true;
      s.onload = () => { s.setAttribute('data-loaded', '1'); resolve(); };
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }

  function getFocusable(container) {
    if (!container) return [];
    const sel = 'a[href], area[href], input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"]), [contenteditable]';
    return Array.from(container.querySelectorAll(sel)).filter((el) => el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  // Creates an inert controller for a given overlay element. enable() will inert all siblings
  // along the ancestor chain; disable() restores previous attributes.
  function createInertController(overlay) {
    const changed = [];
    function enable() {
      changed.length = 0;
      if (!overlay) return;
      let node = overlay;
      while (node && node !== document.body) {
        const parent = node.parentElement;
        if (!parent) break;
        Array.from(parent.children).forEach((sibling) => {
          if (sibling === node) return;
          try { changed.push({ el: sibling, prevInert: sibling.inert, prevAria: sibling.getAttribute && sibling.getAttribute('aria-hidden') }); } catch (e) { changed.push({ el: sibling }); }
          try { sibling.inert = true; } catch (e) {}
          try { sibling.setAttribute && sibling.setAttribute('aria-hidden', 'true'); } catch (e) {}
        });
        node = parent;
      }
      // Try to put overlay on top
      try {
        overlay.style.position = overlay.style.position || 'fixed';
        overlay.style.top = overlay.style.top || '0';
        overlay.style.left = overlay.style.left || '0';
        overlay.style.width = overlay.style.width || '100%';
        overlay.style.height = overlay.style.height || '100%';
        overlay.style.zIndex = overlay.style.zIndex || String(2147483000);
      } catch (e) {}
    }
    function disable() {
      changed.forEach((rec) => {
        const el = rec && rec.el;
        if (!el) return;
        try {
          if (typeof rec.prevInert !== 'undefined') el.inert = rec.prevInert;
          else try { el.inert = false; } catch (e) {}
        } catch (e) {}
        try {
          if (typeof rec.prevAria !== 'undefined' && rec.prevAria !== null) el.setAttribute('aria-hidden', rec.prevAria);
          else el.removeAttribute && el.removeAttribute('aria-hidden');
        } catch (e) {}
      });
      changed.length = 0;
    }
    return { enable, disable };
  }

  // Focus trap utility: cycles Tab/Shift+Tab within modal; restores previous focus on deactivate.
  function createFocusTrap(modal, opts) {
    opts = opts || {};
    let previouslyFocused = null;
    let handler = null;
    function onKey(e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (opts.onEscape) opts.onEscape(e);
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = getFocusable(modal);
      if (!focusable.length) { e.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) { last.focus(); e.preventDefault(); }
      } else {
        if (document.activeElement === last) { first.focus(); e.preventDefault(); }
      }
    }
    function activate() {
      previouslyFocused = document.activeElement;
      handler = onKey;
      document.addEventListener('keydown', handler, true);
      const focusable = getFocusable(modal);
      if (focusable.length) focusable[0].focus();
      else modal.focus && modal.focus({ preventScroll: true });
    }
    function deactivate() {
      if (handler) { document.removeEventListener('keydown', handler, true); handler = null; }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') previouslyFocused.focus();
      previouslyFocused = null;
    }
    return { activate, deactivate };
  }

  window.ModalAssist = window.ModalAssist || { loadInertPolyfill, createInertController, createFocusTrap, getFocusable };
})();

// Convenience: createModalManager binds inert + focus trap + show/hide helpers.
// Options: { trap: true|false, closable: true|false, moveToBody: true|false }
(function () {
  function createModalManager(overlay, modal, opts) {
    opts = opts || {};
    let placeholder = null;
    let moved = false;
    function moveToBody() {
      if (!overlay || moved) return;
      try {
        placeholder = document.createComment('modal-overlay-placeholder');
        overlay.parentNode && overlay.parentNode.replaceChild(placeholder, overlay);
        document.body.appendChild(overlay);
        moved = true;
      } catch (e) { moved = false; }
    }
    function restoreMove() {
      if (!overlay || !moved) return;
      try {
        if (placeholder && placeholder.parentNode) placeholder.parentNode.replaceChild(overlay, placeholder);
      } catch (e) {}
      moved = false;
    }

    const inertCtrl = (typeof window.ModalAssist !== 'undefined' && window.ModalAssist.createInertController) ? window.ModalAssist.createInertController(overlay) : null;
    const focusTrap = (opts.trap !== false && typeof window.ModalAssist !== 'undefined' && window.ModalAssist.createFocusTrap) ? window.ModalAssist.createFocusTrap(modal, { onEscape: () => { if (opts.closable) manager.close(); } }) : null;

    async function open() {
      // ensure polyfill
      try { await (window.ModalAssist && window.ModalAssist.loadInertPolyfill && window.ModalAssist.loadInertPolyfill()); } catch (e) {}
      if (opts.moveToBody) moveToBody();
      try { inertCtrl && inertCtrl.enable(); } catch (e) {}
      try { overlay.style.display = 'flex'; overlay.removeAttribute && overlay.removeAttribute('aria-hidden'); overlay.setAttribute && overlay.setAttribute('aria-hidden', 'false'); } catch (e) {}
      try { focusTrap && focusTrap.activate(); } catch (e) {}
    }

    function close() {
      try { focusTrap && focusTrap.deactivate(); } catch (e) {}
      try { overlay.style.display = 'none'; overlay.setAttribute && overlay.setAttribute('aria-hidden', 'true'); } catch (e) {}
      try { inertCtrl && inertCtrl.disable(); } catch (e) {}
      if (opts.moveToBody) restoreMove();
    }

    const manager = { open, close, moveToBody, restoreMove };
    return manager;
  }

  if (window.ModalAssist) window.ModalAssist.createModalManager = createModalManager;
})();
