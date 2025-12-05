(function(window){
  // Minimal strings helper. Loads STRINGS/strings.json and exposes a small API:
  // - Strings.get(key) -> returns string for 'en' (fallback)
  // - Strings.apply(root) -> populates elements with data-i18n and data-i18n-placeholder
  // - Strings.ready -> a Promise that resolves when strings are loaded
  const BASE_PATH = '/STRINGS/strings.json';
  const DEFAULT_LOCALE = 'en';
  const Strings = {
    _data: {},
    ready: null,
    async load() {
      try {
        const resp = await fetch(BASE_PATH, {cache: 'no-store'});
        if (!resp.ok) throw new Error('Failed to load strings.json');
        this._data = await resp.json();
      } catch (e) {
        console.warn('Strings.load error', e);
        this._data = {};
      }
    },
    get(key, locale) {
      locale = locale || DEFAULT_LOCALE;
      const entry = this._data && this._data[key];
      if (!entry) {
        console.warn('Missing string key:', key);
        return '';
      }
      return entry[locale] || entry[DEFAULT_LOCALE] || '';
    },
    apply(root) {
      if (!root) root = document;
      // data-i18n -> textContent
      const els = root.querySelectorAll('[data-i18n]');
      els.forEach(el => {
        const key = el.getAttribute('data-i18n');
        const text = this.get(key);
        if (text !== undefined) el.textContent = text;
      });
      // data-i18n-placeholder -> placeholder attribute
      const phEls = root.querySelectorAll('[data-i18n-placeholder]');
      phEls.forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        const text = this.get(key);
        if (text !== undefined) el.setAttribute('placeholder', text);
      });
      // data-i18n-aria -> aria-label
      const ariaEls = root.querySelectorAll('[data-i18n-aria]');
      ariaEls.forEach(el => {
        const key = el.getAttribute('data-i18n-aria');
        const text = this.get(key);
        if (text !== undefined) el.setAttribute('aria-label', text);
      });
    }
  };

  Strings.ready = Strings.load();

  window.Strings = Strings;
})(window);
