**Containers Strategy**

This document records the agreed conventions for container layout, styling, and initialization. Follow these rules when adding or refactoring containers.

**1. Page shell and placeholders**

- The root `index.html` is a minimal page-shell that declares shared/global assets and placeholder containers. Typical placeholders:
  - `#toolbar-container` — injected/initialized after login (toolbar UI)
  - `#main-container` — the main visual area; inside this container place sub-placeholders such as:
    - `#login-container` — login fragment is injected here at startup
    - `#example1-container` — just for example
    - `#example2-container` — just for example
  - `#footer-container` — footer area

- The shell should only load global scripts and styles. Container-specific CSS/JS should live inside each container's folder and be loaded by `index.html` or the container's init module per the rules below.

**2. Container files and structure**

- Each container lives under `CONTAINERS/<container-name>/` and should include at minimum:
  - `<container-name>.html` — a markup fragment (no `<html>`, `<head>`, or `<body>`) containing only the DOM elements for that container.
  - `<container-name>.css` — all styles for that container (no inline styles). The container CSS may reference global CSS variables and tokens from `STYLES/` or `global_styles.css`.
  - `<container-name>_init.js` — a small init module that injects the fragment into its placeholder and wires behavior. Keep initialization idempotent and fast.
  - `<container-name>.js` — a module that holds additional container logic that doesn't belong in the init purview (e.g., helpers, renderers).
  - `<container-name>_something.js` — optional split files for clarity (e.g., `_auth`, `_errors`) when the codebase grows.

Example folder:

CONTAINERS/login/
- login.html
- login.css
- login_init.js
- login.js
- login_auth.js

**Naming conventions**

- Prefer a consistent suffix style for files. Suggested pattern:
  - `login.html` (fragment)
  - `login.css` (styles)
  - `login_init.js` (init + injection)
  - `login_auth.js`, `login_errors.js`, `login.js` (behavioral splits)

Use underscores consistently across the repo 

**3. Injection pattern (no iframes)**

- Do not use iframes for containers. Containers are injected into placeholders in the shell using the following pattern:
  1. `index.html` includes a placeholder `<div id="login-container"></div>` and links the container stylesheet: `<link rel="stylesheet" href="CONTAINERS/login/login.css">`.
  2. The container init `CONTAINERS/login/login_init.js` fetches `CONTAINERS/login/login.html` (fragment), parses it, imports its nodes, and appends them into `#login-container`.
  3. After insertion the init module runs any small DOM initialization (show overlay, focus first input) and exposes any helpers on `window` or a module-scope object.

- The init module should avoid duplicating global styles, and must not add inline styles to elements — instead toggle classes or use styles defined in the container CSS.

**Loader snippet (example)**

Use a short, reusable loader in `<container>_init.js` to fetch and inject the fragment. Example (concise):

```js
// login_init.js (example)
async function mountFragment(path, placeholderId){
  const resp = await fetch(path); const text = await resp.text();
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const target = document.getElementById(placeholderId);
  Array.from(doc.body.childNodes).forEach(n => target.appendChild(document.importNode(n, true)));
}
mountFragment('CONTAINERS/login/login.html','login-container');
```

This keeps `index.html` minimal and ensures the container's DOM and scripts live in the container folder.

**4. Styling rules**

- All styles for a container must live in its `*.css` file inside the container folder. Avoid inline `style` attributes in markup.
- Shared tokens, variables and common components live under `STYLES/` (or `global/`) and should be imported by container CSS via global link tags in `index.html` or by referencing the common stylesheet.

**Reuse UI elements from `STYLES/`**

- Many UI primitives and elements (buttons, textboxes, labels, utility helpers) are pre-defined in the `STYLES/` folder. When building a container, prefer reusing these elements and classes rather than creating new ones.
- If a required UI element does not yet exist in `STYLES/` (for example, a `datepicker` or a specialized card), consider adding the primitive to `STYLES/` first so it becomes reusable across containers.

- Critical, tiny toolbar or header rules that prevent FOUC may be inlined in `index.html` under a clearly labeled `<style id="critical-...">` block. Keep these minimal and only for layout-critical rules.

**5. JavaScript conventions**

- Modules that initialize containers should be small and idempotent. They should:
  - fetch and inject fragment markup
  - wire event listeners and unsubscribes
  - expose minimal helpers on `window` (e.g., `window.loginInit.showResend(true)`) or return an object for other modules to import

- Avoid blocking the main thread during init. Heavy work (data fetching, rendering large lists) should be done asynchronously and show progress states.

**6. Accessibility & focus management**

- When a modal-like login is injected, the init script must manage focus (focus the email input) and set appropriate ARIA attributes (`aria-hidden`, `aria-modal`, `role="dialog"`).
- The modal overlay should be hidden by default in CSS and only shown by the init script after the fragment is injected to prevent FOUC.

**Accessibility checklist (recommended)**

- Focus the primary control on show (e.g., email input).
- Trap focus inside a modal while open; restore focus to the triggering element on close.
- Provide keyboard shortcuts (Esc to close if allowed) and visible focus styles.
- Use `aria-live` / `role="status"` for non-modal status messages and `aria-describedby` for error fields.

**7. Auth and security**

- Client-side code must never contain server-only secrets. Keep SUPABASE service keys and other secrets on the server.
- Auth flows (magic-link, session-check) should live in dedicated modules (e.g., `login_auth.js`) and call server endpoints for privileged operations.

**8. Error handling & visibility**

- Each container may include a local errors module (e.g., `login_errors.js`) to map error codes to user-facing messages and to centralize retry logic.
- Init modules should surface a friendly fallback message inside their placeholder if the fragment fails to load.

**Caching & deployment notes**

- Consider cache-control and cache-busting for fragment HTML and container CSS during deploys. Fragments can be cached aggressively in production, but provide a versioning strategy for updates.
- If you inline critical CSS in `index.html` to prevent FOUC, remember CSP implications (nonce/SHA) and keep the inlined block minimal.

**9. Adding a new container — checklist**

1. Create `CONTAINERS/<name>/<name>.html` (fragment only). Keep DOM minimal and semantic.
2. Create `CONTAINERS/<name>/<name>.css` and reference global tokens where possible.
3. Add `CONTAINERS/<name>/<name>_init.js` to inject the fragment and initialize it.
4. Add any additional modules (`_auth`, `_errors`) as needed.
5. Link the container stylesheet from `index.html` (recommended) and add the init script to `index.html` or to a module loader sequence.
6. Test loading the page with JavaScript disabled — the container stylesheet should still load; show a graceful message if JS is required.

**Strings & localization**

- **Source all visible text from `STRINGS/strings.json`:** All user-visible text (titles, labels, button text, help copy, error and status messages) must come from `STRINGS/strings.json` or a container-specific file under `STRINGS/`. Do not hard-code visible text directly inside HTML fragments.

- **HTML fragments as placeholders:** Use `data-i18n` attributes or empty elements as placeholders in fragments. Example:

  ```html
  <h1 data-i18n="login.title"></h1>
  <label for="email" data-i18n="login.email.label"></label>
  <button data-i18n="login.submit"></button>
  ```

- **Init scripts populate text:** `*_init.js` modules should call a shared strings helper (e.g., from `STRINGS/strings.js`) to populate DOM text after injection. Prefer a small API such as `Strings.apply(rootElement)` or `Strings.get(key)` and provide a fallback locale and missing-key logging.

- **Dynamic values & safety:** For strings that include variables (e.g., `welcome.user = "Welcome, {name}"`), perform safe substitution in code and always escape user-provided values before inserting into the DOM.

- **Stable keys & namespaces:** Use dot-separated, namespaced keys (e.g., `login.title`, `login.email.placeholder`, `errors.network.timeout`) to keep keys stable and discoverable.

**Suggested JSON shape:** Store translations keyed by message id, with language codes as nested properties. Example `STRINGS/strings.json` shape:

  ```json
  {
    "example.tools": {
      "en": "Tools",
      "pt": "Ferramentas",
      "de": "Werkzeuge",
      "fr": "Outils",
      "it": "Strumenti"
    }
  }
  ```

- **App language:** Although the file may include several languages, this application is English-only for now. Init code should read the `en` entry for each key and gracefully fall back to a documented default (preferably `en`) when a language value is missing. Log missing keys for later extraction when you internationalize.

- **Accessibility:** Populate `aria-*` attributes and `aria-describedby` values using the strings helper (do not hardcode accessible text). Use `aria-live` regions for dynamic status strings and populate them from `STRINGS` as well.

**Code style & formatting**

- **CSS — vertical property style:** Write CSS with one property per line to make diffs and reviews easier. Example:

  ```css
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 6px;
    background: var(--color-primary);
  }
  ```

- **Scope and naming:** Keep container CSS scoped using container ids or well-prefixed classnames (e.g., `#login-container .field` or `.login--field`). Avoid creating globals unless they belong in `STYLES/`.

- **HTML fragments:** Fragments must be markup-only (no head/body). Avoid inline `style` attributes and inline scripts; keep semantics clear and minimal.

- **JavaScript style:** Use ES modules, keep `*_init.js` small and idempotent, and prefer explicit exports. Only expose small, documented helpers to `window` when integration is required.

- **Formatting & tooling:** Adopt standard formatters and linters in contributors' workflow:
  - `prettier` for HTML/JS formatting
  - `stylelint` for CSS linting (optionally enforce vertical property order)
  - `eslint` for JavaScript quality

- **Line endings & encoding:** Use LF line endings and UTF-8 encoding across the repo. Ensure files end with a single newline.

- **Commits:** Keep commits focused and small (one responsibility per commit). This improves reviewability for style-only changes.

- **Exceptions:** Minimal critical CSS in `index.html` is allowed to prevent FOUC; annotate the block and keep it tiny.

---


