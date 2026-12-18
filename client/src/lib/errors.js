// Explains common browser errors in plain words. Runs locally, so it uses no AI tokens.
const lineOf = (content, pattern) => {
  const at = content.split('\n').findIndex((l) => pattern.test(l));
  return at < 0 ? null : at + 1;
};

const idsIn = (files) => new Set(files.filter((f) => f.name.endsWith('.html')).flatMap((f) => [...f.content.matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1])));

/* Looks for a selector in the script that matches nothing in the HTML. */
function missingElement(script, files) {
  const ids = idsIn(files);
  const html = files.filter((f) => f.name.endsWith('.html')).map((f) => f.content).join('\n');
  for (const [, byId, selector] of script.matchAll(/getElementById\(\s*['"]([^'"]+)['"]|querySelector(?:All)?\(\s*['"]([#.][\w-]+)['"]/g)) {
    if (byId && !ids.has(byId)) return `No element has id="${byId}", so getElementById returns null.`;
    if (selector?.startsWith('#') && !ids.has(selector.slice(1))) return `No element has id="${selector.slice(1)}", so querySelector('${selector}') returns null.`;
    if (selector?.startsWith('.') && !new RegExp(`class\\s*=\\s*["'][^"']*\\b${selector.slice(1)}\\b`).test(html)) return `No element has the class "${selector.slice(1)}".`;
  }
  return null;
}

const KINDS = [
  {
    match: /Cannot (read|set) propert(?:y|ies) of (null|undefined)/i,
    plain: 'Your JavaScript is using something that is not there, often an HTML element that does not exist or has not loaded yet.',
    fixes: ['Check that the id or class in the script matches the HTML exactly.', 'Put the <script> at the end of <body>, or add defer.', 'Check the value with if (element) before using it.'],
    cause: (script, files) => missingElement(script, files),
  },
  {
    match: /(\S+) is not defined/i,
    plain: 'The code uses a name that was never created.',
    fixes: ['Check the spelling and capital letters.', 'Declare it with const or let before using it.', 'If it lives in another file, load that script first.'],
    cause: (script, files, m) => `"${m[1]}" has no declaration that the browser can see here.`,
  },
  {
    match: /(\S+) is not a function/i,
    plain: 'Something is being called like a function but is not one.',
    fixes: ['Check the spelling of the method name.', 'Log the value to see what it really is.'],
    cause: (script, files, m) => `"${m[1]}" holds a different kind of value.`,
  },
  {
    match: /SyntaxError|Unexpected (token|identifier|end of input|string|number)|Invalid or unexpected/i,
    plain: 'The browser could not read the code, so none of that script ran.',
    fixes: ['Look for a missing bracket, brace, quote or comma near the line.', 'Press Format: it points at the first place that does not parse.'],
  },
  { match: /already been declared/i, plain: 'The same name is declared twice.', fixes: ['Rename one of them, or remove the second let/const.'] },
  { match: /Assignment to constant/i, plain: 'The code changes a value declared with const.', fixes: ['Declare it with let if it has to change.'] },
  { match: /Could not load/i, plain: 'A file the page asks for could not be loaded.', fixes: ['Check the file name and path.', 'Make sure the file is in the project.'] },
  { match: /Failed to fetch|NetworkError/i, plain: 'A request to another server failed.', fixes: ['Check the address and your connection.', 'The other server may not allow requests from a sandboxed page.'] },
];

export function investigate(error, files) {
  const where = error.match(/\((?:([^()]+?) )?line (\d+)\)\s*$/);
  const file = files.find((f) => f.name === where?.[1]) ?? null;
  let line = file ? Number(where[2]) : null;
  const script = file?.content ?? files.filter((f) => f.name.endsWith('.js')).map((f) => f.content).join('\n');
  const kind = KINDS.find((k) => k.match.test(error));
  const match = kind && error.match(kind.match);

  let target = file;
  // Errors from inline code carry no file, so find the name the message mentions.
  if (!target && /(\S+) is not (defined|a function)/.test(error)) {
    const name = error.match(/(\S+) is not/)[1].replace(/[^\w$]/g, '');
    target = files.find((f) => /\.(js|html)$/.test(f.name) && f.content.includes(name)) ?? null;
    if (target && name) line = lineOf(target.content, new RegExp(`\\b${name}\\b`));
  }
  const lines = target?.content.split('\n') ?? [];
  const excerpt = line ? lines.slice(Math.max(0, line - 3), line + 2).map((text, i) => ({ number: Math.max(1, line - 2) + i, text })) : [];

  return {
    error,
    file: target?.name ?? null,
    line,
    excerpt,
    plain: kind?.plain ?? 'The script stopped with an error.',
    cause: kind?.cause?.(script, files, match) ?? null,
    fixes: kind?.fixes ?? ['Read the message and check the line it points to.', 'Add console.log before that line to see the values.'],
  };
}
