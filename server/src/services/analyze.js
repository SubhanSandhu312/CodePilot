import { parse as parseHtml } from 'node-html-parser';
import { parse as parseJs } from 'acorn';
import { review } from './review.js';

const COST = { error: 12, warning: 5, tip: 2 };

function checkHtml(file, names, add) {
  const root = parseHtml(file.content);
  const q = (s) => root.querySelectorAll(s);
  if (!/^\s*<!doctype html>/i.test(file.content)) add('warning', 'Missing <!DOCTYPE html>', 'Add it as the first line so the browser uses standards mode.');
  if (!q('html[lang]').length) add('warning', 'The page language is not set', 'Add lang="en" to the <html> tag.');
  if (!q('title').some((t) => t.text.trim())) add('warning', 'Missing page title', 'Add a <title> inside <head>.');
  if (!q('meta[name="viewport"]').length) add('warning', 'Not ready for phones', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  if (!q('h1').length) add('tip', 'No main heading', 'Give the page one <h1>.');
  for (const img of q('img')) {
    if (img.getAttribute('alt') === undefined) add('error', `Image without alt text (${img.getAttribute('src') || 'no src'})`, 'Describe the image, or use alt="" if it is decoration.');
  }
  const labelled = new Set(q('label').map((l) => l.getAttribute('for')).filter(Boolean));
  const wrapped = new Set(q('label').flatMap((l) => l.querySelectorAll('input, select, textarea')));
  for (const field of q('input, select, textarea')) {
    if (['hidden', 'submit', 'button', 'reset'].includes(field.getAttribute('type'))) continue;
    if (!wrapped.has(field) && !labelled.has(field.getAttribute('id')) && !field.getAttribute('aria-label')) {
      add('error', 'Form field without a label', `Add a <label> for the ${field.getAttribute('name') || field.getAttribute('id') || field.rawTagName} field.`);
    }
  }
  const ids = q('[id]').map((e) => e.getAttribute('id'));
  for (const id of new Set(ids.filter((value, i) => ids.indexOf(value) !== i))) add('error', `Duplicate id "${id}"`, 'Every id must be unique on a page.');
  for (const [selector, attr] of [['script[src]', 'src'], ['link[rel="stylesheet"]', 'href']]) {
    for (const el of q(selector)) {
      const target = (el.getAttribute(attr) || '').replace(/^\.\//, '');
      if (target && !/^(https?:|\/\/|data:)/.test(target) && !names.has(target)) add('error', `Missing file "${target}"`, 'The page links to a file that is not in this project.');
    }
  }
}

const categoryOf = (file, title) => {
  if (/alt text|label|language|heading|page title/i.test(title)) return 'Accessibility';
  if (/phones|small screens/i.test(title)) return 'Mobile';
  if (/Syntax|braces|Duplicate id|Missing file/i.test(title)) return 'Bugs';
  return file.endsWith('.js') ? 'Readability' : 'Organisation';
};

export function analyze(files) {
  const names = new Set(files.map((f) => f.name));
  const issues = [];
  const usage = files.filter((f) => /\.(html|js)$/i.test(f.name)).map((f) => f.content).join('\n');
  const css = files.filter((f) => f.name.endsWith('.css'));

  for (const file of files) {
    const add = (level, title, advice) => issues.push({ level, file: file.name, title, advice, category: categoryOf(file.name, title) });
    if (file.name.endsWith('.html')) checkHtml(file, names, add);
    if (file.name.endsWith('.js')) {
      try {
        parseJs(file.content, { ecmaVersion: 'latest', sourceType: /^\s*(import|export)\b/m.test(file.content) ? 'module' : 'script' });
      } catch (err) {
        add('error', `Syntax error: ${err.message}`, 'The script will not run until this is fixed.');
      }
      if (/(^|[;{]\s*)var\s/m.test(file.content)) add('tip', 'Uses var', 'Prefer const, or let when the value changes.');
    }
    if (file.name.endsWith('.css')) {
      const clean = file.content.replace(/\/\*[\s\S]*?\*\//g, '');
      if ((clean.match(/{/g) || []).length !== (clean.match(/}/g) || []).length) add('error', 'Unbalanced braces', 'A { or } is missing.');
      const selectors = clean.replace(/{[^{}]*}/g, '{}');
      const used = new Set([...selectors.matchAll(/[.#]([A-Za-z_][\w-]*)/g)].map((m) => m[1]));
      for (const name of used) {
        if (!new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(usage)) add('tip', `Possibly unused selector "${name}"`, 'No HTML or JavaScript file mentions it.');
      }
    }
  }
  if (css.length && !css.some((f) => /@media|flex-wrap|auto-fit|auto-fill|clamp\(|minmax\(|max-width/.test(f.content))) {
    issues.push({ level: 'tip', file: css[0].name, category: 'Mobile', title: 'Layout may not adapt to small screens', advice: 'Use max-width, flex-wrap or a media query.' });
  }
  if (!files.some((f) => f.name.endsWith('.html'))) issues.push({ level: 'warning', file: '', category: 'Organisation', title: 'No HTML page', advice: 'Add index.html so there is something to preview.' });

  review(files, (level, category, file, title, advice) => issues.push({ level, category, file, title, advice }));

  const score = Math.max(0, 100 - issues.reduce((n, i) => n + COST[i.level], 0));
  return { score, issues };
}
