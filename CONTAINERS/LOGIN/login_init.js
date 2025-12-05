// login_init.js
// Loads the login fragment into #login-container, initializes focus, shows the overlay,
// and uses `inert` to prevent interaction with the page behind the modal.
(function () {
  // Load the reusable ModalAssist helper if not already loaded on the page.
  function ensureModalAssist() {
    return new Promise((resolve) => {
      if (window.ModalAssist) return resolve(window.ModalAssist);
      const existing = document.querySelector('script[data-name="modal-assist"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.ModalAssist));
        existing.addEventListener('error', () => resolve(window.ModalAssist));
        return;
      }
      const s = document.createElement('script');
      s.setAttribute('data-name', 'modal-assist');
      s.src = '/HELPERS/modalAssist.js';
      s.async = true;
      s.onload = () => resolve(window.ModalAssist);
      s.onerror = () => resolve(window.ModalAssist);
      document.head.appendChild(s);
    });
  }

  async function loadLogin() {
    try {
      const resp = await fetch('/CONTAINERS/LOGIN/login.html', { cache: 'no-store' });
      if (!resp.ok) throw new Error('Failed to load login.html: ' + resp.status);
      const html = await resp.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');

      // Inject fragment child nodes into #login-container
      const target = document.getElementById('login-container');
      if (!target) {
        console.warn('No #login-container found to mount login fragment');
        return;
      }

      const frag = document.createDocumentFragment();
      Array.from(doc.body.childNodes).forEach((node) => frag.appendChild(document.importNode(node, true)));
      target.appendChild(frag);

      // Ensure the login behavior script is loaded (attaches handlers to injected DOM)
      try {
        if (!document.getElementById('login-behavior-script')) {
          const s = document.createElement('script');
          s.id = 'login-behavior-script';
          s.src = '/CONTAINERS/LOGIN/login.js';
          target.appendChild(s);
        }
        if (!document.getElementById('login-auth-script')) {
          const a = document.createElement('script');
          a.id = 'login-auth-script';
          a.src = '/CONTAINERS/LOGIN/login_auth.js';
          target.appendChild(a);
        }
      } catch (e) {
        console.warn('Failed to attach login scripts', e);
      }

      // After insertion: apply localized strings (if available)
      try {
        if (window.Strings && typeof window.Strings.apply === 'function') {
          if (window.Strings.ready instanceof Promise) await window.Strings.ready;
          window.Strings.apply(target);
        }
      } catch (err) {
        console.warn('Strings.apply failed', err);
      }

      const overlay = target.querySelector('#login-overlay');
      const modal = target.querySelector('#login-modal');
      const email = target.querySelector('#login-email');

      // Load shared modal helpers and wire up inert + focus-trap via ModalAssist
      await ensureModalAssist();
      try { await (window.ModalAssist && window.ModalAssist.loadInertPolyfill && window.ModalAssist.loadInertPolyfill()); } catch (e) {}

      // Create a modal manager but opt-out of tab-trap for login (trap: false)
      const modalManager = (window.ModalAssist && window.ModalAssist.createModalManager && overlay && modal)
        ? window.ModalAssist.createModalManager(overlay, modal, { trap: false, closable: overlay && overlay.hasAttribute && overlay.hasAttribute('data-closable') })
        : null;

      function openModal() {
        if (!overlay) return;
        try { modalManager ? modalManager.open() : (function () { try { const ctrl = window.ModalAssist && window.ModalAssist.createInertController && window.ModalAssist.createInertController(overlay); ctrl && ctrl.enable(); } catch (e) {} })(); } catch (e) {}
        // Focus first meaningful element (don't force trap)
        if (email) {
          try { overlay.style.display = 'flex'; overlay.removeAttribute && overlay.removeAttribute('aria-hidden'); overlay.setAttribute && overlay.setAttribute('aria-hidden', 'false'); email.focus(); const val = email.value; email.value = ''; email.value = val; } catch (e) {}
        }
      }

      function closeModal() {
        if (!overlay) return;
        try { modalManager ? modalManager.close() : (function () { try { const ctrl = window.ModalAssist && window.ModalAssist.createInertController && window.ModalAssist.createInertController(overlay); ctrl && ctrl.disable(); } catch (e) {} overlay.style.display = 'none'; overlay.setAttribute && overlay.setAttribute('aria-hidden', 'true'); })(); } catch (e) {}
      }

      // Decide whether to show modal: avoid showing if there's already a session
      // or if the URL contains magic-link tokens (they will be handled by login_auth).
      function urlHasAuthFragment() {
        try {
          const h = location.hash || '';
          return /access_token=|refresh_token=|type=recovery/.test(h);
        } catch (e) { return false; }
      }

      function localStorageHasSupabaseSession() {
        try {
          // Supabase client stores an auth token in localStorage with key like 'sb-<project>-auth-token'
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k) continue;
            if (/^sb-[^-]+-auth-token$/.test(k) || /-auth-token$/.test(k) && k.startsWith('sb-')) return true;
          }
        } catch (e) {}
        return false;
      }

      function shouldShowModal() {
        // If a magic-link returned tokens in the hash, don't show the modal (login_auth will finalize session)
        if (urlHasAuthFragment()) return false;
        // If a session appears to be present in localStorage, skip showing modal
        if (localStorageHasSupabaseSession()) return false;
        return true;
      }

      // Apply initial state: show modal only when no existing session and no auth fragment
      if (overlay && shouldShowModal()) openModal();

      // Expose a small helper for other login modules
      window.loginInit = {
        showResend(show) {
          const btn = document.getElementById('login-resend'); if (!btn) return;
          btn.classList.toggle('hidden', !show);
          // When the resend action is visible, hide the primary send button
          // to avoid showing two competing full-width actions. Use classes
          // so styles remain in CSS instead of inline styles.
          const submit = document.getElementById('login-submit'); if (submit) submit.classList.toggle('hidden', show);
        },
        close() { closeModal(); },
        open() { openModal(); }
      };
      // Ensure initial visibility state: resend hidden, submit shown
      try { window.loginInit.showResend(false); } catch (e) {}
    } catch (e) {
      console.error('login_init error', e);
      const target = document.getElementById('login-container');
      if (target) target.innerHTML = '<p>Unable to load login. Open <a href="/CONTAINERS/LOGIN/login.html">login fragment</a>.</p>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadLogin);
  else loadLogin();
})();
