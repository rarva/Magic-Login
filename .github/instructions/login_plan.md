Plan Summary:

Goal: Modal, English-only magic-link login whose visible text loads from strings.json via strings.js; client persists Supabase session; server exposes /api/me to report isAdmin (you will set admin flags directly in the DB); and a reusable helpers/busyCursor.js toggles the busy mouse cursor during network activity. Default post-sign-in redirect: /admin/providers.
-----------------------
Files to Add (scaffold)
-----------------------
Strings: strings.json, strings.js
Login UI: login.html, login.css, login.js
Server: SERVER/ROUTES/me.js (GET /api/me)
DB helpers: DB/db_shared.js (SERVER/worker helpers: isAdmin, addAdminAudit, upsertFingerprint, createProvider)
Helpers: helpers/busyCursor.js (export setBusy(true|false))
 Email helpers: EMAIL/email_validations.js (validate, normalize, and perform light deliverability checks before sending magic links)
------------------------------------
Elements (login modal — IDs & roles)
------------------------------------
Modal overlay: login-overlay — backdrop (non-dismissible); the app lands on the login form and remains until the user completes sign-in.
Modal dialog: login-modal — role="dialog", aria-modal="true", aria-labelledby="login-title". This modal is non-closable by design for this app.
Title: login-title — text from STRINGS.
Form: login-form — novalidate, toggles aria-busy.
Email label: label[for=login-email] — text from login.email_label.
Email input: login-email — type="email", name="email", autocomplete="email", required.
Inline error: login-email-error — role="alert", shows format errors.
Hidden redirect: redirect-to — default /admin/providers.
Submit button: login-submit — text from login.submit; disabled while sending.
Status area: login-status — role="status", aria-live="polite".
Resend button: login-resend (optional) — shown after cooldown; text login.resend.
Help link: login-help — login.help.
Admin UI visibility: client will reveal admin controls after `/api/me` reports `isAdmin:true`. The specific dashboard button element and its placement are deferred to a later task.
Data-i18n attributes: data-i18n="login.key" on all visible text nodes (populated by strings.js).
-------------------------------
User Flows (happy & edge cases)
-------------------------------
Happy Path — First-time on device

App loads directly to the login modal (landing view), focus is set to `login-email`.
User enters email → client validates, calls Supabase magic-link API while setBusy(true) and disables login-submit.
Client shows login-status = login.sent_success; user checks inbox and clicks the magic link.
App receives redirect, client finalizes session (supabase.auth.getSession() / onAuthStateChange()), calls `GET /api/me` to get `{ isAdmin }`.
After the redirect the application opens the normal client view (no automatic navigation to an admin area). The difference for admin users is that the client will reveal a control (for example, a button) that opens the dashboard container; non-admin users will not see that control. The exact dashboard UI and placement are out of scope for this plan and will be implemented later. Session persists; no new email required on subsequent visits until the session is cleared or expires.

Return Visit (weekly/monthly)

On load the client calls `supabase.auth.getSession()` (or listens to `onAuthStateChange`). If a valid session exists and refresh tokens are enabled, the app proceeds to the signed-in view and bypasses the login modal. If the session is missing or expired, the app shows the login modal (which must be completed to continue).

Invalid Input

Client-side validation shows `login-email-error`; no API call.

Email normalization: the client should normalize the email before submitting (trim whitespace, convert to lower-case, and perform unicode normalization). Server-side/email helpers in `EMAIL/` must also normalize and validate before saving records or forwarding to Supabase to ensure consistent canonical email keys (this is important for admin lookups and preventing duplicate accounts).

Link Expired / Invalid

Redirect handler detects invalid session; show login.link_expired in modal and allow re-send.

No Delivery / Resend

After cooldown, `login-resend` becomes available; show `login.help` guidance if repeated failure. Consider server-side rate limits.

Admin Onboarding (manual)

You insert a row in admins table directly. After the user completes magic-link sign-in, GET /api/me will return isAdmin:true and the client reveals admin UI (dashboard button).
Sensitive Actions

Optionally require re-auth (fresh magic link) for destructive admin operations.

Behavioral & Security Notes

Session persistence: Use Supabase refresh tokens and SDK (client stores session) so users who sign in monthly/weekly don’t re-check email each visit unless the session is cleared/expired.
Keys: Client only gets SUPABASE_URL and SUPABASE_ANON_KEY. Keep SUPABASE_SERVICE_ROLE_KEY server-only.
Accessibility: Modal must trap focus, use `aria-live` for `login-status`, initial focus on `login-email`. NOTE: the modal is intentionally non-closable for this app; ensure the copy clearly explains why sign-in is required and provide an accessible help/support link for users who cannot complete sign-in. Avoid permanently trapping keyboard or screen-reader users without a path to get help.
Busy cursor: helpers/busyCursor.js toggles a CSS class on document.body (e.g., .busy-cursor { cursor: progress !important; }); called by login.js and other network helpers via setBusy(true|false).
Rate-limiting: Add server-side throttles if magic-link abuse is a concern.

---

## Session-Persistence Summary

### What were the problems

- **Magic-link fragment handling with hash-based SPA routes:** Supabase redirected to a URL containing a fragment token while the app uses hash routing (e.g., `#/admin/providers#access_token=...`). The client code originally expected the token at the start of `location.hash` and missed tokens embedded after a route fragment.
- **Missing runtime env on client:** The static site served on a different origin/port (e.g., `localhost:5500`) did not have `window.__ENV` populated, so the Supabase client couldn't be initialized (no `SUPABASE_URL`/`ANON_KEY`).
- **Client calling backend on wrong origin:** After the session was set, `finalizeSession()` called `/api/me` relative to the static origin (`localhost:5500`), which returned 404 because the API runs on `localhost:3000`.
- **Scope bug causing ReferenceError:** `API_BASE` was declared inside `init()` but referenced from `finalizeSession()`, causing `ReferenceError`.
- **Fragile API base fallback:** The client inferred `API_BASE` by guessing `:3000` when not present, which is brittle and not ideal for production.

### Steps taken to solve session-persistence testing

1. **Robust fragment parsing:** Added `extractHashParam(name)` to parse `location.hash` by splitting on `#` and `&`, allowing extraction of `access_token` and `refresh_token` even when the hash contains SPA routes. Added `clearAuthFragment()` to remove tokens from the URL safely (`history.replaceState`).
2. **Explicit session setting:** When tokens are found in the hash, call `supabase.auth.setSession({ access_token, refresh_token })` so `supabase-js` persists the session into `localStorage`. Immediately call `getSession()` and `finalizeSession()` to synchronize client state.
3. **Ensure Supabase UMD is loaded:** `loadSupabaseUmd()` ensures the UMD bundle is available before creating the client and calling `setSession`.
4. **Fix API base and scope:** Added `API_BASE` handling: read `window.__ENV.API_BASE` (populated by the backend) and fall back to `location.origin`. Moved computation into `finalizeSession()` so it doesn't trigger `ReferenceError`.
5. **Serve runtime env from backend:** `SERVER/index.js` now serves `/HELPERS/env.js` that includes `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `API_BASE` (prefers `process.env.API_BASE`). `index.html` updated to try loading `http://<host>:3000/HELPERS/env.js` first then fallback to static `HELPERS/env.js` when necessary.
6. **Add explicit API_BASE to `.env.local`:** Added `API_BASE=http://localhost:3000` so the runtime endpoint returns a correct API base during local development.
7. **Fix client usage:** Updated `login_auth.js` to use `API_BASE` when calling `/api/me` so calls go to the real API host, not the static origin.
8. **Iterative testing:** The magic-link flow was tested end-to-end: Supabase logs show `/otp` and `/verify`, the browser received the hash, the client parsed the token, saved session to `localStorage`, and the backend `/api/me` returned `isAdmin:false`. Session persistence testing was marked complete.

### Checklist / notes for future issues (real-case scenario)

- **Tokens in URL fragment & SPA routing:** Parse tokens anywhere inside `location.hash` (split on `#` and `&`) and clear them after use with `history.replaceState`.
- **Runtime env & public keys:** Expose only public runtime values to the browser (anon key, public Supabase URL, API base). Never expose service role keys. Prefer server-served `window.__ENV` populated at request-time.
- **API base:** Client should call backend using explicit `API_BASE` from the server; avoid guessing host/port in production. For dev, set `API_BASE=http://localhost:3000`.
- **Session persistence:** Use `supabase.auth.setSession()` when handling fragments so `supabase-js` persists sessions. Then `getSession()` + server `/api/me` to validate.
- **Observability & error handling:** Log auth events on server; provide admin-only debug endpoints for auth logs. Handle 4xx/5xx in UI with clear instructions.
- **Security:** Clear tokens from URL after use; use TLS and secure SameSite cookies when applicable; rate-limit magic-link sends.
- **Deployment:** For multi-instance backends, replace in-memory rate-limiter with Redis or similar shared store. Ensure `API_BASE` is correctly set for production (e.g., `https://api.example.com`).

### Debug checklist if session fails later

1. Check Supabase auth logs for `/otp` and `/verify` and their HTTP statuses.
2. Confirm browser URL after following the magic link contains `access_token` (may appear after a route fragment).
3. In browser console:
	- `location.hash` — verify token exists.
	- `Object.keys(localStorage)` — look for `sb-*-auth-token`.
	- `await window._supabase.auth.getSession()` — inspect session.
	- `console.log('window.__ENV', window.__ENV)` — verify `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `API_BASE`.
4. Call server `/api/me` with the access token to verify server-side acceptance.
5. If `getSession()` is empty, ensure supabase UMD loaded and client created with correct env values.
6. If `/api/me` 404s, confirm the client is calling `${API_BASE}/api/me` and `API_BASE` points to the backend.

### Quick fixes (common failures)

- Missing `window.__ENV`: ensure `env.js` loads from the backend origin or include env at build time for static hosts.
- Token in hash but not persisted: call `supabase.auth.setSession()` with parsed tokens.
- 404 from `/api/me`: set `API_BASE` in runtime env or configure client properly.
- `ReferenceError` for API variables: keep shared runtime values in `window.__ENV` and avoid local-scope assumptions.

## Reuse & Integration Options

As implemented, the login UX is tied to this repo's backend (runtime env, API routes, admin checks, SendGrid flow). That makes a straight copy/paste into another project fail unless the other project provides the same runtime pieces. It can, however, be made reusable. Below are pragmatic integration options and what each requires.

- Quick reuse (dev/demo): **client-only mode**
	- What it does: client calls Supabase directly (uses anon key + Supabase URL) and handles token fragment locally.
	- Pros: no backend required; easy to drop into any static site for demos/dev.
	- Cons: no server-side admin-checks, no SendGrid control, no server-side rate-limits or logging.
	- What to change: make `login_auth.js` accept a runtime flag `USE_BACKEND=false`, and document the required `window.__ENV` keys: `SUPABASE_URL`, `SUPABASE_ANON_KEY`. Optionally provide a small snippet to populate static `HELPERS/env.js` for the new project.

- Safe reuse (recommended for production): **portable client + required backend contract**
	- What it does: client expects a small backend surface (runtime env endpoint + two API endpoints).
	- Required backend endpoints:
		- `GET /HELPERS/env.js` → sets `window.__ENV` (SUPABASE_URL, SUPABASE_ANON_KEY, API_BASE)
		- `POST /api/auth/send-magic-link` (or allow client to call Supabase directly when `USE_BACKEND=false`)
		- `GET /api/me` → validate Bearer token and return `{ isAdmin }`
	- Pros: keeps server-side protections, admin checks, logging, SendGrid control.
	- What to change: keep current design but document the contract and required env vars; make `API_BASE` explicit in `window.__ENV` and avoid any repo-specific assumptions.

- Full packaging (best long-term): **publishable login package / static bundle**
	- What it does: bundle login HTML/CSS/JS into a single distributable (npm package or static bundle) with a small integration README and runtime config.
	- Pros: easiest to integrate across many projects; you control defaults and expose config hooks.
	- What to change: refactor to be configuration-driven (no hardcoded routes), add clear env contract, create README and example integration.

Concrete immediate actions you can take from here:
- Add `USE_BACKEND` runtime flag and implement client-only fallback in `login_auth.js` for demos.
- Add `CONTAINERS/LOGIN/README.md` documenting the required `window.__ENV` keys and integration steps.
- Provide a dev-only `HELPERS/env.js` containing public anon keys for local static demos (do not ship this to production).
- Later: bundle the login UI as a single static asset or npm package for cross-project reuse.

