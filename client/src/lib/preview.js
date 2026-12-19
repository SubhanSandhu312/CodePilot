/*
 * Builds one HTML document from the project files for a sandboxed iframe.
 * The iframe has no same-origin access, so user code cannot reach the app or its cookies.
 */
const clean = (path) => path.replace(/^(\.\/|\/)/, '').split(/[?#]/)[0];
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];

const BRIDGE = `<script>(() => {
  const send = (data) => parent.postMessage({ source: 'codepilot', ...data }, '*');
  const show = (v) => {
    if (typeof v === 'string') return v;
    if (v instanceof Error) return v.stack || v.message;
    if (v instanceof Element) return v.outerHTML.slice(0, 200);
    try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
  };
  for (const level of ['log', 'info', 'warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { original(...args); send({ level, text: args.map(show).join(' ') }); };
  }
  addEventListener('error', (e) => {
    const text = e.message || (e.target && e.target !== window ? 'Could not load ' + (e.target.src || e.target.href) : '');
    const file = e.filename && e.filename.startsWith('data:') ? decodeURIComponent(e.filename.split(';name=')[1].split(',')[0]) + ' ' : '';
    if (text) send({ level: 'error', text: text + (e.lineno ? ' (' + file + 'line ' + e.lineno + ')' : '') });
  }, true);
  addEventListener('unhandledrejection', (e) => send({ level: 'error', text: 'Unhandled promise rejection: ' + show(e.reason) }));
  // Sandboxed pages have no storage, so give them one that lasts until the next run.
  for (const name of ['localStorage', 'sessionStorage']) {
    const map = new Map();
    Object.defineProperty(window, name, { value: {
      getItem: (k) => map.get(String(k)) ?? null,
      setItem: (k, v) => map.set(String(k), String(v)),
      removeItem: (k) => map.delete(String(k)),
      clear: () => map.clear(),
      key: (i) => [...map.keys()][i] ?? null,
      get length() { return map.size; },
    } });
  }
  addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href]');
    if (!link || e.defaultPrevented) return;
    const href = link.getAttribute('href');
    if (href.startsWith('#')) {
      e.preventDefault();
      if (href.length > 1) document.getElementById(href.slice(1))?.scrollIntoView();
      else scrollTo(0, 0);
    } else if (!/^(https?:|mailto:|tel:|javascript:|data:)/i.test(href)) {
      e.preventDefault();
      send({ navigate: href });
    }
  });
  addEventListener('submit', (e) => { if (!e.defaultPrevented) e.preventDefault(); });

  /* "Explain my website": remember listeners, then describe whatever is clicked. */
  const listeners = [];
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, handler, options) {
    if (listeners.length < 500) listeners.push({ target: this, type, handler });
    return add.call(this, type, handler, options);
  };
  let inspecting = false;
  let marked = null;
  const mark = (el) => {
    if (marked) marked.el.style.outline = marked.outline;
    marked = el && { el, outline: el.style.outline };
    if (el) el.style.outline = '2px solid #2447c9';
  };
  const rulesFor = (el) => {
    const found = [];
    const walk = (list, file, media) => {
      for (const rule of list) {
        if (rule.selectorText) {
          if (el.matches(rule.selectorText)) {
            let count = 0;
            try { count = document.querySelectorAll(rule.selectorText).length; } catch { /* not a valid selector here */ }
            found.push({ file, media, selector: rule.selectorText, style: rule.style.cssText.slice(0, 300), count });
          }
        } else if (rule.cssRules && (!rule.media || matchMedia(rule.media.mediaText).matches)) walk(rule.cssRules, file, rule.media ? rule.media.mediaText : media);
      }
    };
    for (const sheet of document.styleSheets) {
      const owner = sheet.ownerNode;
      try { walk(sheet.cssRules, (owner && owner.dataset.file) || 'this page', ''); } catch { /* external sheet */ }
    }
    return found.slice(-12);
  };
  const handlersFor = (el) => {
    const out = [];
    const name = (t) => (t === window ? 'window' : t === document ? 'document' : '<' + t.tagName.toLowerCase() + (t.id ? ' #' + t.id : '') + '>');
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      for (const a of node.attributes) if (a.name.startsWith('on')) out.push({ type: a.name.slice(2), on: name(node), code: a.value.slice(0, 200) });
    }
    for (const l of listeners) {
      const t = l.target;
      if (t === document || t === window || (t.contains && t.contains(el))) out.push({ type: l.type, on: name(t), code: String(l.handler).slice(0, 200) });
    }
    return out.slice(0, 10);
  };
  const describe = (el) => {
    const style = getComputedStyle(el);
    const computed = {};
    for (const p of ['display', 'position', 'width', 'height', 'color', 'background-color', 'font-size', 'margin', 'padding']) computed[p] = style.getPropertyValue(p);
    mark(null);
    const html = el.outerHTML.slice(0, 400);
    const rules = rulesFor(el);
    mark(el);
    const tag = el.tagName.toLowerCase();
    return { tag, id: el.id, classes: [...el.classList], index: [...document.getElementsByTagName(tag)].indexOf(el), html, rules, handlers: handlersFor(el), computed };
  };
  /* "Drag to code": move an element with the pointer, then tell the editor how far it went. */
  let dragging = false;
  let drag = null;
  let moved = null;
  const restore = (m) => {
    if (!m) return;
    if (m.style === null) m.el.removeAttribute('style'); else m.el.setAttribute('style', m.style);
  };
  const place = (d, dx, dy) => {
    const el = d.el;
    if (d.method === 'relative') {
      el.style.position = 'relative';
      el.style.left = dx + 'px';
      el.style.top = dy + 'px';
    } else {
      el.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)' + (d.base === 'none' ? '' : ' ' + d.base);
    }
  };
  add.call(window, 'message', (e) => {
    if (e.source !== parent || !e.data || e.data.source !== 'codepilot-parent') return;
    if ('inspect' in e.data) {
      inspecting = e.data.inspect;
      if (!inspecting) mark(null);
    }
    if ('drag' in e.data) {
      dragging = e.data.drag;
      document.documentElement.style.cursor = dragging ? 'grab' : '';
      if (!dragging) { restore(moved); moved = null; }
    }
    if (e.data.undoMove) { restore(moved); moved = null; }
    if (e.data.keepMove) moved = null;
  });
  add.call(window, 'pointerdown', (e) => {
    if (!dragging || e.button !== 0 || !(e.target instanceof Element)) return;
    const el = e.target;
    if (el === document.documentElement || el === document.body) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    restore(moved);
    moved = null;
    const style = getComputedStyle(el);
    const inline = el.getAttribute('style');
    const flow = style.display === 'inline' && !(el instanceof HTMLImageElement);
    const method = style.position === 'absolute' || style.position === 'fixed' ? 'offset' : flow ? 'relative' : 'translate';
    const num = (v) => (parseFloat(v) || 0);
    drag = {
      el, x: e.clientX, y: e.clientY, dx: 0, dy: 0, method, style: inline, base: style.transform,
      from: { left: num(style.left), top: num(style.top), right: num(style.right), bottom: num(style.bottom) },
      info: (() => { const tag = el.tagName.toLowerCase(); return { tag, id: el.id, classes: [...el.classList], index: [...document.getElementsByTagName(tag)].indexOf(el), inline, rules: rulesFor(el) }; })(),
    };
    el.style.cursor = 'grabbing';
    el.style.userSelect = 'none';
  }, true);
  add.call(window, 'pointermove', (e) => {
    if (!drag) return;
    e.preventDefault();
    drag.dx = Math.round(e.clientX - drag.x);
    drag.dy = Math.round(e.clientY - drag.y);
    place(drag, drag.dx, drag.dy);
  }, true);
  const drop = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (Math.abs(d.dx) < 3 && Math.abs(d.dy) < 3) { restore(d); return; }
    // Back to how the page wrote it, then show the move without the helper styles.
    if (d.style === null) d.el.removeAttribute('style'); else d.el.setAttribute('style', d.style);
    place(d, d.dx, d.dy);
    moved = d;
    send({ move: { ...d.info, dx: d.dx, dy: d.dy, method: d.method, from: d.from } });
  };
  add.call(window, 'pointerup', drop, true);
  add.call(window, 'pointercancel', drop, true);
  add.call(window, 'click', (e) => {
    if (!dragging) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  add.call(window, 'click', (e) => {
    if (!inspecting) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.target instanceof Element) { const element = describe(e.target); send({ element }); }
  }, true);
})();</script>`;

export function findPage(files, wanted) {
  const byName = (name) => files.find((f) => f.name === name && f.name.endsWith('.html'));
  return byName(wanted) || byName('index.html') || files.find((f) => f.name.endsWith('.html'));
}

export function buildPreview(files, pageName) {
  const map = new Map(files.map((f) => [f.name, f.content]));
  const page = findPage(files, pageName);
  let html = page?.content;
  if (html === undefined) {
    const scripts = files.filter((f) => f.name.endsWith('.js')).map((f) => `<script src="${f.name}"></script>`).join('');
    html = `<!DOCTYPE html><html><head></head><body>${scripts}</body></html>`;
  }
  const folder = page?.name.includes('/') ? page.name.slice(0, page.name.lastIndexOf('/') + 1) : '';
  const lookup = (path) => {
    if (!path || /^([a-z]+:|\/\/)/i.test(path)) return undefined;
    return map.get(folder + clean(path)) ?? map.get(clean(path));
  };

  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const css = /stylesheet/i.test(attr(tag, 'rel') || '') ? lookup(attr(tag, 'href')) : undefined;
    return css === undefined ? tag : `<style data-file="${clean(attr(tag, 'href'))}">\n${css.replace(/<\/style/gi, '<\\/style')}\n</style>`;
  });

  // Scripts become data: URLs so that error line numbers match the file and defer still works.
  html = html.replace(/(<script\b[^>]*?\ssrc\s*=\s*)(["'])([^"']*)\2/gi, (whole, before, quote, src) => {
    const code = lookup(src);
    if (code === undefined) return whole;
    return `${before}${quote}data:text/javascript;charset=utf-8;name=${encodeURIComponent(clean(src))},${encodeURIComponent(code).replace(/'/g, '%27')}${quote}`;
  });

  html = html.replace(/(<img\b[^>]*?\ssrc\s*=\s*)(["'])([^"']+\.svg)\2/gi, (whole, start, quote, src) => {
    const svg = lookup(src);
    return svg === undefined ? whole : `${start}${quote}data:image/svg+xml,${encodeURIComponent(svg)}${quote}`;
  });

  for (const marker of [/<head\b[^>]*>/i, /<html\b[^>]*>/i, /<!doctype[^>]*>/i]) {
    if (marker.test(html)) return html.replace(marker, (found) => found + BRIDGE);
  }
  return BRIDGE + html;
}
