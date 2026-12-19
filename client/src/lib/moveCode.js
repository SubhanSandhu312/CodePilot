/*
 * "Drag to code": turns a drag in the preview into an edit of the project files.
 *
 * The preview reports which element moved, by how many pixels, and how the browser
 * positions it (method). We then write the smallest change that gives the same result:
 *
 *   translate  ->  transform: translate(Xpx, Ypx)       (does not push other elements)
 *   relative   ->  position: relative; left; top        (for inline text elements)
 *   offset     ->  left / top (or right / bottom)       (for absolute and fixed elements)
 *
 * The change goes where it will actually win: the element's own style="" if it has one,
 * else the one CSS rule that styles only this element, else a new #id rule, else style="".
 */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const px = (n) => `${Math.round(n * 100) / 100}px`;
const num = (text) => Number.parseFloat(text);
const lineAt = (content, index) => content.slice(0, index).split('\n').length;

/** How far the element moved, in words. */
export function describeMove({ dx, dy }) {
  const parts = [];
  if (dx) parts.push(`${Math.abs(dx)}px ${dx > 0 ? 'right' : 'left'}`);
  if (dy) parts.push(`${Math.abs(dy)}px ${dy > 0 ? 'down' : 'up'}`);
  return parts.join(', ');
}

/* ---------- Declarations ---------- */

/** Reads "a: 1px; b: 2px" into a map, keeping each property's text as written. */
export function readDeclarations(text) {
  const out = new Map();
  for (const m of text.matchAll(/(?:^|;|\{)\s*([a-z-]+)\s*:\s*([^;}]*)/gi)) out.set(m[1].toLowerCase(), m[2].trim());
  return out;
}

/** Adds up every translate in a transform and keeps the other functions (rotate, scale...). */
export function mergeTransform(existing, dx, dy) {
  let x = dx;
  let y = dy;
  const rest = (existing ?? '').replace(/translate(X|Y)?\(\s*(-?[\d.]+)px\s*(?:,\s*(-?[\d.]+)px\s*)?\)/gi, (whole, axis, a, b) => {
    if (axis === 'X') x += num(a);
    else if (axis === 'Y') y += num(a);
    else {
      x += num(a);
      y += num(b ?? '0');
    }
    return '';
  }).replace(/\s+/g, ' ').trim();
  const move = x && y ? `translate(${px(x)}, ${px(y)})` : x ? `translateX(${px(x)})` : y ? `translateY(${px(y)})` : '';
  return [move, rest === 'none' ? '' : rest].filter(Boolean).join(' ') || 'none';
}

/** The declarations that reproduce the move, given what the target already declares. */
export function declarationsFor(move, declared) {
  const { dx, dy, method, from } = move;
  const out = [];
  const px0 = (name) => {
    const v = declared.get(name);
    return v && /^-?[\d.]+px$/.test(v) ? num(v) : null;
  };
  if (method === 'translate') {
    out.push(['transform', mergeTransform(declared.get('transform'), dx, dy)]);
  } else if (method === 'relative') {
    if (!declared.has('position') || declared.get('position') === 'static') out.push(['position', 'relative']);
    if (dx) out.push(['left', px((px0('left') ?? 0) + dx)]);
    if (dy) out.push(['top', px((px0('top') ?? 0) + dy)]);
  } else {
    // Absolute and fixed: keep to the side the page already uses.
    if (dx) {
      const byRight = declared.has('right') && !declared.has('left');
      out.push(byRight ? ['right', px((px0('right') ?? from.right) - dx)] : ['left', px((px0('left') ?? from.left) + dx)]);
    }
    if (dy) {
      const byBottom = declared.has('bottom') && !declared.has('top');
      out.push(byBottom ? ['bottom', px((px0('bottom') ?? from.bottom) - dy)] : ['top', px((px0('top') ?? from.top) + dy)]);
    }
  }
  return out;
}

/** Writes declarations into the text of a rule body or a style attribute. */
export function setDeclarations(body, decls, { inline = false } = {}) {
  let next = body;
  for (const [name, value] of decls) {
    const own = new RegExp(`((?:^|;|\\{)\\s*)${escape(name)}(\\s*:\\s*)([^;}]*)`, 'i');
    if (own.test(next)) {
      next = next.replace(own, (_, before, colon) => `${before}${name}${colon}${value}`);
      continue;
    }
    if (inline) {
      next = `${next.trim().replace(/;$/, '')}${next.trim() ? '; ' : ''}${name}: ${value};`;
      continue;
    }
    // Same indentation as the last declaration, or one level in.
    const tail = next.match(/\s*$/)[0];
    const base = next.slice(0, next.length - tail.length);
    const sep = !base.trim() || /[;{]$/.test(base) ? '' : ';';
    if (next.includes('\n')) {
      const indent = base.match(/\n([ \t]+)\S[^\n]*$/)?.[1] ?? '  ';
      next = `${base}${sep}\n${indent}${name}: ${value};${tail.includes('\n') ? tail : '\n'}`;
    } else {
      next = `${base}${sep} ${name}: ${value}; `;
    }
  }
  return next;
}

/* ---------- Finding the place to write ---------- */

/** Brace depth at an index, ignoring comments and strings. */
function depthAt(css, index) {
  let depth = 0;
  const head = css.slice(0, index).replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length)).replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (c) => ' '.repeat(c.length));
  for (const ch of head) {
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
  }
  return depth;
}

/** Finds `selector { ... }` at the top level of a stylesheet. Returns the body's bounds. */
export function findRule(css, selector) {
  const pattern = new RegExp(`(^|[}\\n;/])\\s*(${selector.trim().split(/\s+/).map(escape).join('\\s+')})\\s*\\{`, 'g');
  let found = null;
  for (const m of css.matchAll(pattern)) {
    const open = m.index + m[0].length - 1;
    // Rules in a @media block are not what the page shows at its normal width.
    if (depthAt(css, m.index + m[0].indexOf(m[2])) !== 0) continue;
    const close = css.indexOf('}', open);
    if (close > 0) found = { open: open + 1, close };
  }
  return found;
}

/** Finds an element's start tag in an HTML file. */
export function findTag(html, element) {
  const tags = [...html.matchAll(new RegExp(`<${escape(element.tag)}\\b[^>]*>`, 'gi'))];
  const byId = element.id && tags.find((t) => new RegExp(`\\sid\\s*=\\s*["']${escape(element.id)}["']`).test(t[0]));
  const found = byId || (element.id ? null : tags[element.index]);
  return found ? { start: found.index, text: found[0] } : null;
}

const styleAttr = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/i;

function editInline(files, page, element, move) {
  const file = files.find((f) => f.name === page);
  const tag = file && findTag(file.content, element);
  if (!tag) return null;
  const found = tag.text.match(styleAttr);
  const declared = readDeclarations(found?.[2] ?? '');
  const decls = declarationsFor(move, declared);
  let text;
  if (found) {
    text = tag.text.replace(styleAttr, (_, quote, value) => ` style=${quote}${setDeclarations(value, decls, { inline: true }).trim()}${quote}`);
  } else {
    const value = setDeclarations('', decls, { inline: true }).trim();
    text = tag.text.replace(/\s*\/?>$/, (end) => ` style="${value}"${end.trim() === '/>' ? ' />' : '>'}`);
  }
  const content = file.content.slice(0, tag.start) + text + file.content.slice(tag.start + tag.text.length);
  return { changes: [{ name: file.name, content }], file: file.name, line: lineAt(file.content, tag.start), where: 'its style attribute', decls };
}

function editRule(files, fileName, selector, move) {
  const file = files.find((f) => f.name === fileName);
  const rule = file && findRule(file.content, selector);
  if (!rule) return null;
  const body = file.content.slice(rule.open, rule.close);
  const decls = declarationsFor(move, readDeclarations(body));
  const content = file.content.slice(0, rule.open) + setDeclarations(body, decls) + file.content.slice(rule.close);
  return { changes: [{ name: file.name, content }], file: file.name, line: lineAt(file.content, rule.open), where: `the ${selector} rule`, decls };
}

function addRule(files, fileName, selector, move) {
  const file = files.find((f) => f.name === fileName);
  if (!file) return null;
  const decls = declarationsFor(move, new Map());
  const block = `\n${selector} {\n${decls.map(([n, v]) => `  ${n}: ${v};`).join('\n')}\n}\n`;
  const content = `${file.content.replace(/\s*$/, '')}\n${block}`;
  return { changes: [{ name: file.name, content }], file: file.name, line: lineAt(content, content.length - block.length + 2), where: `a new ${selector} rule`, decls };
}

/**
 * Plans the edit for a move. Returns { ok: true, changes, file, line, where, decls, summary }
 * or { ok: false, reason } when the element cannot be traced to the files.
 */
export function planMove(files, move, page) {
  if (!move.dx && !move.dy) return { ok: false, reason: 'The element did not move.' };
  const html = files.find((f) => f.name === page);
  if (!html || !findTag(html.content, move)) return { ok: false, reason: 'This element is created by JavaScript, so it is not in the HTML.' };
  const names = new Set(files.map((f) => f.name));
  let plan = null;
  if (move.inline) {
    plan = editInline(files, page, move, move);
  } else {
    // The last rule written only for this element wins the cascade.
    const own = move.rules.filter((r) => names.has(r.file) && !r.media && !r.selector.includes(',') && r.count === 1);
    const rule = own.at(-1);
    if (rule) plan = editRule(files, rule.file, rule.selector, move);
    if (!plan && move.id) {
      const sheet = move.rules.find((r) => names.has(r.file))?.file ?? files.find((f) => /\.css$/i.test(f.name))?.name;
      if (sheet) plan = addRule(files, sheet, `#${move.id}`, move);
    }
    if (!plan) plan = editInline(files, page, move, move);
  }
  if (!plan) return { ok: false, reason: 'Could not find where to write the change.' };
  return { ok: true, ...plan, summary: `${plan.decls.map(([n, v]) => `${n}: ${v}`).join('; ')} in ${plan.file}` };
}
