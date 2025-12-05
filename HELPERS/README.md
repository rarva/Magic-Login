# ModalAssist (HELPERS/modalAssist.js)

This helper exposes a small set of utilities for safely showing modal dialogs in complex layouts. It handles:
- Loading an `inert` polyfill when the browser doesn't support `Element.inert`.
- Making the page behind the modal inert (preventing focus/interaction) by traversing the overlay's ancestor chain and inerting siblings.
- A simple focus-trap that keeps keyboard focus inside the modal and restores the previous focus on close.

The helper is available on the page as `window.ModalAssist` once `/HELPERS/modalAssist.js` is loaded.

API
---

- `ModalAssist.loadInertPolyfill()`
  - Returns a `Promise` that resolves after attempting to load a WICG inert polyfill (no-op if native `inert` exists).
  - Uses `https://unpkg.com/wicg-inert@3/dist/inert.min.js` by default.

- `ModalAssist.createInertController(overlayElement)`
  - Returns an object `{ enable(), disable() }`.
  - `enable()` will set `inert = true` / `aria-hidden="true"` on all siblings along the ancestor chain of `overlayElement`, and record previous values so `disable()` can restore them.
  - `disable()` restores recorded attributes (previous `inert` and `aria-hidden`).
  - This approach works when the overlay/modal is nested inside `main` or other stacking contexts.

- `ModalAssist.createFocusTrap(modalElement, opts)`
  - Returns an object `{ activate(), deactivate() }`.
  - `activate()` saves the currently focused element, attaches keyboard handlers, and focuses the first focusable element inside the modal.
  - `deactivate()` removes handlers and restores previous focus.
  - `opts` (optional): `{ onEscape: function }` — called when the user presses `Escape`.

- `ModalAssist.getFocusable(container)`
  - Helper that returns an array of currently focusable elements inside `container`.

Usage Patterns
---

1) Direct usage from a module already on the page

```js
// Ensure ModalAssist is loaded (if your build doesn't include it)
if (!window.ModalAssist) {
  const s = document.createElement('script');
  s.src = '/HELPERS/modalAssist.js';
  document.head.appendChild(s);
  await new Promise(res => s.onload = res);
}

await ModalAssist.loadInertPolyfill();

const overlay = document.querySelector('#my-overlay');
const modal = document.querySelector('#my-modal');
const inertCtrl = ModalAssist.createInertController(overlay);
const focusTrap = ModalAssist.createFocusTrap(modal, { onEscape: () => { /* close logic */ } });

// To open the modal
inertCtrl.enable();
overlay.style.display = 'flex';
overlay.removeAttribute('aria-hidden');
overlay.setAttribute('aria-hidden', 'false');
focusTrap.activate();

// To close the modal
focusTrap.deactivate();
overlay.style.display = 'none';
overlay.setAttribute('aria-hidden', 'true');
inertCtrl.disable();
```

2) Dynamic loader in an initializer (example: `CONTAINERS/LOGIN/login_init.js`)

```js
// ensureModalAssist() loads the helper if not present
await ensureModalAssist();
await ModalAssist.loadInertPolyfill();
const inertController = ModalAssist.createInertController(overlay);
const focusTrap = ModalAssist.createFocusTrap(modal, { onEscape: () => { closeModal(); } });
```

3) Notes for stacking contexts and inspection

- If your page uses complex stacking contexts (z-index, transforms), the overlay element can still be visually obscured by ancestor contexts. Consider moving the overlay to be a direct child of `document.body` when opening the modal, then restoring it on close.

Example: move overlay to body on open

```js
const placeholder = document.createComment('overlay-placeholder');
function moveOverlayToBody(overlay) {
  overlay.parentNode.replaceChild(placeholder, overlay);
  document.body.appendChild(overlay);
}
function restoreOverlay(overlay) {
  if (placeholder.parentNode) placeholder.parentNode.replaceChild(overlay, placeholder);
}
```

- The helper already tries to set `position: fixed` and a very large `z-index` on the overlay when `enable()` runs. For particularly stubborn layouts, prefer moving the overlay to `body` as shown above.

Accessibility
---

- The helper sets both `inert` and `aria-hidden` where possible to maximize compatibility across browsers and assistive technologies.
- When using `createFocusTrap`, the previously-focused element is restored on `deactivate()`.
- Use `role="dialog"` and `aria-modal="true"` on your modal container to further clarify semantics for assistive tech.

Notes & Caveats
---

- `ModalAssist` is intentionally small and unopinionated; it provides primitives that modules can compose. It does not create overlays or UI markup for you.
- For production, consider bundling `modalAssist.js` with your build instead of loading it from `/HELPERS` on demand.
- The polyfill is loaded from an external CDN; if your environment requires an internal copy, swap the `src` to your hosted version.

License
---

- This helper is provided without license header. Follow your project's license.
