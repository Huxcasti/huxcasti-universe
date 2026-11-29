// The shared portfolio preference also works on a link opened directly from a résumé.
window.HuxcastiLanguage = (() => {
  const valid = value => value === 'es' || value === 'en';
  const detect = () => (navigator.languages?.length ? navigator.languages : [navigator.language])
    .filter(Boolean).map(tag => tag.toLowerCase().split('-')[0]).find(valid) || 'es';
  let language = detect();
  const explicit = false;
  const messages = new Map();
  const originals = new WeakMap();
  const originalAttrs = new WeakMap();
  const formatters = [];
  const normalize = value => value.trim().replace(/\s+/g, ' ');

  function remember() {
    document.documentElement.lang = language;

  }
  remember();

  function text(source) {
    if (language !== 'en') return source;
    const clean = normalize(source);
    const translated = messages.get(clean) ?? formatters.map(format => format(clean)).find(value => value != null);
    if (translated == null) return source;
    return source.replace(/\S[\s\S]*\S|\S/, () => translated);
  }

  function localize(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1 && /^(SCRIPT|STYLE|SVG|NOSCRIPT|TEXTAREA|HX-LANGUAGE)$/i.test(node.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType === 3) {
        if (!node.data.trim()) continue;
        if (!originals.has(node)) originals.set(node, node.data);
        const value = text(originals.get(node));
        if (node.data !== value) node.data = value;
        continue;
      }
      for (const attr of ['alt','aria-label','placeholder','title','content']) {
        if (!node.hasAttribute(attr) || (attr === 'content' && node.getAttribute('name') !== 'description')) continue;
        if (!originalAttrs.has(node)) originalAttrs.set(node, {});
        const attrs = originalAttrs.get(node);
        attrs[attr] ??= node.getAttribute(attr);
        const value = text(attrs[attr]);
        if (node.getAttribute(attr) !== value) node.setAttribute(attr, value);
      }
      if (node.dataset.imageTemplate) {
        const target = node.tagName === 'SOURCE' ? 'srcset' : 'src';
        const url = node.dataset.imageTemplate.replace('{lang}', language);
        if (node.getAttribute(target) !== url) node.setAttribute(target, url);
      }
      if (node.tagName === 'A') updateLink(node);
    }
  }

  function updateLink(anchor) {
    const original = anchor.dataset.sourceHref || anchor.getAttribute('href');
    if (!original || original.startsWith('#')) return;
    const url = new URL(original, location.href);
    if (explicit && url.origin === location.origin && (['/', '/index.html', '/perfil.html','/demo-just-be-you.html','/demo-cine.html','/cotizar/','/cotizar/index.html'].includes(url.pathname))) {
      anchor.dataset.sourceHref = original;
      url.searchParams.set('lang', language);
      anchor.setAttribute('href', url.pathname + url.search + url.hash);
    } else if (url.hostname === 'wa.me' && url.searchParams.has('text')) {
      anchor.dataset.sourceHref = original;
      url.searchParams.set('text', text(url.searchParams.get('text')));
      anchor.href = language === 'es' ? original : url.href;
    }
  }

  window.addEventListener('languagechange', () => {
    const next = detect();
    if (next === language) return;
    language = next;
    remember();
    window.dispatchEvent(new Event('huxcasti-language'));
  });
  function subscribe(callback) {
    window.addEventListener('huxcasti-language', callback);
    return () => window.removeEventListener('huxcasti-language', callback);
  }

  class LanguageMenu extends HTMLElement {
    connectedCallback() { this.hidden = true; this.style.setProperty('display','none','important'); }
  }
  customElements.define('hx-language', LanguageMenu);
  return {
    current: () => language, text, localize, subscribe, updateLink,
    add(catalog) { for (const [source, target] of Object.entries(catalog)) messages.set(normalize(source), target); },
    formatWith(format) { formatters.push(format); },
    bindPage() { const render = () => localize(document.documentElement); render(); subscribe(render); }
  };
})();
