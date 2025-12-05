Login Plan — Summary & Status

Goal: Implement a user-facing login modal using Supabase magic-link auth, with server-side admin checks, runtime env handling, localization, and real email sending (SendGrid). Provide good debugability, accessibility, and basic abuse protection.

## Completed: Core UI & Client

- [x] **STRINGS loader:** `STRINGS/strings.json` + `STRINGS/strings.js` — strings-driven UI.
- [x] **Login fragment:** `CONTAINERS/LOGIN/login.html` — modal DOM (now uses `#/admin/providers` hash redirect by default).
- [x] **Styling:** `CONTAINERS/LOGIN/login.css` — login styles; added `.input-error` for email errors.
- [x] **Behavior:** `CONTAINERS/LOGIN/login.js` — validation, normalization, send magic-link, resend cooldown, error highlighting, redirect normalization (handles hashes and relative paths).
- [x] **Fragment injector:** `CONTAINERS/LOGIN/login_init.js` — injects fragment and loads scripts.
- [x] **Session glue:** `CONTAINERS/LOGIN/login_auth.js` — loads Supabase UMD, creates client from runtime env, calls `getSession()` and listens to `onAuthStateChange()`, calls `GET /api/me`, hides overlay, applies `.is-admin`.

## Completed: Server & Runtime

- [x] **Auth endpoints:** `POST /api/auth/send-magic-link` implemented; errors logged to `app.locals.lastAuthLogs`.
- [x] **User check:** `GET /api/me` implemented (verifies token, checks `admins` table).
- [x] **Server bootstrap:** `SERVER/index.js` with env/dotenv, routes and error handling.
- [x] **Runtime env:** dynamic `GET /HELPERS/env.js` serving `window.__ENV` with `SUPABASE_URL` & `SUPABASE_ANON_KEY`, plus static fallback `HELPERS/env.js`.
- [x] **Index load order:** `index.html` updated to load runtime env first, then strings and login init.

## Email & Deliverability

- [x] **SMTP test:** `smtp_test.js` (nodemailer) validated SendGrid SMTP (SendGrid accepted/queued test sends).
- [x] **SendGrid Single Sender:** Single-sender address configured for dev/test.
- [x] **Domain authentication:** Not applicable — no personal sending domain will be used (using SendGrid Single Sender / no domain).

## Accessibility & UX

- [x] **Initial focus:** `#login-email` autofocus implemented.
- [x] **Input error highlight:** Red thin border and error text added for email validation/send errors.
 

## Observability & Safety (Pending / High Priority)

- [x] **Rate-limiting / abuse protection:** add server-side throttle to magic-link endpoint (implemented — simple in-memory limiter mounted).
- [~] **Session persistence testing:** in-progress validation of `getSession()` and `onAuthStateChange` end-to-end.

