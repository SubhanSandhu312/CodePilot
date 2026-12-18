// Finds where an element or CSS rule picked in the preview is written.
const lineAt = (content, index) => content.slice(0, index).split('\n').length;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function locateElement(element, files, page) {
  const file = files.find((f) => f.name === page);
  if (!file) return null;
  const tags = [...file.content.matchAll(new RegExp(`<${escape(element.tag)}\\b[^>]*>`, 'gi'))];
  const byId = element.id && tags.find((t) => new RegExp(`id\\s*=\\s*["']${escape(element.id)}["']`).test(t[0]));
  const found = byId || tags[element.index];
  // Elements created by a script are not in the HTML at all.
  return found ? { file: file.name, line: lineAt(file.content, found.index) } : null;
}

export function locateRule(rule, files) {
  const file = files.find((f) => f.name === rule.file);
  if (!file) return null;
  const pattern = new RegExp(`(^|[}\\n,])\\s*(${rule.selector.split(/\s+/).map(escape).join('\\s+')})\\s*[,{]`);
  const match = file.content.match(pattern);
  return match ? lineAt(file.content, match.index + match[0].indexOf(match[2])) : null;
}

/** The smallest description of an element that still lets the AI answer. */
export function elementContext(element, where) {
  const rules = element.rules.map((r) => `/* ${r.file}${r.media ? ` @media ${r.media}` : ''} */ ${r.selector} { ${r.style} }`).join('\n');
  const handlers = element.handlers.map((h) => `${h.type} on ${h.on}: ${h.code.slice(0, 160)}`).join('\n');
  return [
    `Selected element${where ? ` (${where.file} line ${where.line})` : ''}: ${element.html}`,
    rules && `CSS that applies:\n${rules}`,
    handlers && `Event handlers:\n${handlers}`,
    `Computed: ${Object.entries(element.computed).map(([k, v]) => `${k}: ${v}`).join('; ')}`,
  ].filter(Boolean).join('\n\n').slice(0, 3000);
}
