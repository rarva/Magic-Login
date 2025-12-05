// HELPERS/env.js
// Optional static fallback for runtime env values used by the client.
// In production you should set these at runtime (the server serves /HELPERS/env.js
// with real values). This file provides safe, empty placeholders for local development
// or for static hosting when no server-side injection is available.

window.__ENV = window.__ENV || {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
