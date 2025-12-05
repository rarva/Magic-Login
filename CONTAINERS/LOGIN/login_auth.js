(function(){
  // Minimal client-side Supabase auth helper.
  // Loads the UMD build of supabase-js, creates a client if SUPABASE_URL/ANON_KEY
  // are present, and wires getSession + onAuthStateChange to call /api/me.

  async function loadSupabaseUmd(){
    if (window.supabase && typeof window.supabase.createClient === 'function') return window.supabase;
    return new Promise((resolve, reject) => {
      const src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/dist/umd/supabase.js';
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(window.supabase);
      s.onerror = (e) => reject(new Error('Failed to load supabase UMD'));
      document.head.appendChild(s);
    });
  }

  function hideLoginOverlay(){
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.style.display = 'none';
  }
  function showLoginOverlay(){
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.style.display = 'flex';
  }

  async function init() {
    try {
      const SUPABASE_URL = window.SUPABASE_URL || (window.__ENV && window.__ENV.SUPABASE_URL);
      const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || (window.__ENV && window.__ENV.SUPABASE_ANON_KEY);
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return; // nothing to do

      const supabaseUmd = await loadSupabaseUmd();
      if (!supabaseUmd || typeof supabaseUmd.createClient !== 'function') return;

      window._supabase = supabaseUmd.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, storage: window.localStorage }
      });

      // Helpers: robustly extract params from the hash even when using
      // hash-based SPA routes (e.g. "#/route#access_token=...").
      function extractHashParam(name){
        const hash = location.hash || '';
        const parts = hash.replace(/^#/, '').split(/[#&]/);
        for(const p of parts){
          const kv = p.split('=');
          if(kv[0] === name) return decodeURIComponent(kv.slice(1).join('='));
        }
        return null;
      }
      function clearAuthFragment(){
        try{
          const h = location.hash || '';
          const idx = h.indexOf('#access_token');
          if (idx === -1) return;
          const base = h.slice(0, idx);
          const newUrl = location.pathname + location.search + (base || '');
          history.replaceState(null, document.title, newUrl);
        }catch(e){ /* ignore */ }
      }

      // Compute backend API base: read from runtime env `window.__ENV.API_BASE`.
      // Fall back to `location.origin` if it's not provided (safer than guessing ports).
      const API_BASE = (window.__ENV && window.__ENV.API_BASE) || location.origin;

      // If the magic-link landed tokens in the URL fragment, set the session
      // explicitly so supabase-js persists it to localStorage even when the
      // token is not at the very start of location.hash.
      try{
        const accessToken = extractHashParam('access_token');
        const refreshToken = extractHashParam('refresh_token');
        if (accessToken) {
          if (window._supabase && window._supabase.auth && typeof window._supabase.auth.setSession === 'function'){
            await window._supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
            // Clear tokens from URL to avoid leakage
            clearAuthFragment();
            // finalize session immediately
            try{ const { data } = await window._supabase.auth.getSession(); if (data && data.session) await finalizeSession(data.session); }catch(e){}
          }
        }
      }catch(e){ /* ignore */ }

      // On page load: if a session exists, finalize sign-in
      try {
        const { data } = await window._supabase.auth.getSession();
        const session = data && data.session;
        if (session && session.access_token) await finalizeSession(session);
      } catch (e) {
        // ignore
      }

      // Listen for auth state changes (magic-link redirect triggers this)
      try {
        window._supabase.auth.onAuthStateChange(async (event, session) => {
          if (session && session.access_token) {
            await finalizeSession(session);
          } else {
            // no session: show login
            showLoginOverlay();
          }
        });
      } catch(e) {
        // ignore
      }

    } catch (err) {
      console.warn('login_auth init failed', err);
    }
  }

  async function finalizeSession(session){
    try {
      const token = session.access_token;
      if (!token) return;
      // Compute API_BASE here so finalizeSession works regardless of init() scope
      const API_BASE = (window.__ENV && window.__ENV.API_BASE) || location.origin;
      // Call server to get admin flag on the backend API base (not the static host)
      const resp = await fetch(`${API_BASE}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await resp.json().catch(() => ({}));
      if (j && j.isAdmin) document.body.classList.add('is-admin');
      // hide login overlay
      hideLoginOverlay();
      // expose to app
      if (window.onSignIn && typeof window.onSignIn === 'function') window.onSignIn(j);
    } catch (e) {
      console.warn('finalizeSession error', e);
    }
  }

  // Delay init a bit to let other scripts run
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 40));
  else setTimeout(init, 40);
})();
