// Rule-based submission review and design critique. No AI, so it costs no tokens.
import { parse as parseHtml } from 'node-html-parser';

const NAMED = { white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff', yellow: '#ffff00', pink: '#ffc0cb', orange: '#ffa500', gray: '#808080', grey: '#808080', silver: '#c0c0c0', purple: '#800080' };

function rgb(value) {
  const v = (NAMED[value.trim().toLowerCase()] ?? value).trim().toLowerCase();
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  }
  const parts = v.match(/^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/);
  return parts ? parts.slice(1).map(Number) : null;
}

function contrast(a, b) {
  const light = (c) => {
    const [r, g, bl] = c.map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* Good enough for student stylesheets: innermost blocks only, so @media wrappers are skipped. */
const cssRules = (text) => [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
  selector: selector.trim(),
  props: Object.fromEntries(body.split(';').filter((d) => d.includes(':')).map((d) => [d.slice(0, d.indexOf(':')).trim().toLowerCase(), d.slice(d.indexOf(':') + 1).trim()])),
}));

function design(css, html, add) {
  const families = new Set();
  const spacing = new Set();
  let page = [255, 255, 255];
  for (const file of css) {
    const rules = cssRules(file.content);
    for (const { selector, props } of rules) {
      const background = rgb((props['background-color'] ?? props.background ?? '').split(' ')[0]);
      if (/^(body|html|:root)$/i.test(selector) && background) page = background;
      const text = rgb(props.color ?? '');
      if (text && background && contrast(text, background) < 4.5) {
        add('warning', 'Colour', file.name, `Low text contrast in "${selector}" (${contrast(text, background).toFixed(1)}:1)`, 'Use a much darker or lighter text colour. Aim for at least 4.5:1.');
      }
      if (/button|\.btn/i.test(selector) && !/:/.test(selector) && background && contrast(background, page) < 1.5) {
        add('warning', 'Colour', file.name, `"${selector}" is hard to tell apart from the page background`, 'Give the button a stronger colour or a visible border.');
      }
      if (props['font-family']) families.add(props['font-family'].split(',')[0].replace(/["']/g, '').trim().toLowerCase());
      if (parseFloat(props['font-size']) < 12 && /px$/.test(props['font-size'])) add('warning', 'Typography', file.name, `Very small text in "${selector}" (${props['font-size']})`, 'Keep body text at 14px or more.');
      if (/^\d+px$/.test(props.width) && parseInt(props.width, 10) > 400 && !props['max-width']) add('warning', 'Mobile', file.name, `"${selector}" has a fixed width of ${props.width}`, 'Use max-width so it can shrink on phones.');
      if (/^(none|0)$/.test(props.outline ?? '') && !rules.some((r) => /:focus/.test(r.selector))) add('warning', 'Accessibility', file.name, `"${selector}" removes the focus outline`, 'Keyboard users need to see what is selected. Add a :focus-visible style.');
      for (const [prop, value] of Object.entries(props)) {
        if (/^(margin|padding|gap)/.test(prop)) (value.match(/\b\d+px/g) ?? []).forEach((v) => spacing.add(v));
      }
    }
  }
  const odd = [...spacing].filter((v) => parseInt(v, 10) % 4 !== 0 && v !== '0px');
  if (odd.length > 3) add('tip', 'Spacing', css[0].name, `Inconsistent spacing (${odd.slice(0, 5).join(', ')})`, 'Pick a scale such as 4, 8, 16, 24 and 32px.');
  if (families.size > 2) add('tip', 'Typography', css[0].name, `${families.size} different fonts`, 'Two fonts at most keep a page calm.');

  for (const { file, root } of html) {
    const links = root.querySelectorAll('a');
    if (html.length > 1 && !root.querySelector('nav')) add('tip', 'Navigation', file.name, 'No <nav> menu', 'With more than one page, put the page links in a <nav>.');
    if (links.some((a) => ['', '#'].includes(a.getAttribute('href') ?? ''))) add('warning', 'Navigation', file.name, 'A link goes nowhere', 'Give every link a real target, or use a <button>.');
    if (links.some((a) => /^(click here|here|read more|link)$/i.test(a.text.trim()))) add('tip', 'Navigation', file.name, 'Vague link text', 'Say where the link goes, not "click here".');
    if (root.querySelectorAll('button').some((b) => !b.text.trim() && !b.getAttribute('aria-label'))) add('error', 'Accessibility', file.name, 'A button has no name', 'Add text or aria-label.');
    const levels = root.querySelectorAll('h1,h2,h3,h4,h5,h6').map((h) => Number(h.rawTagName[1]));
    if (levels.some((level, i) => i && level > levels[i - 1] + 1)) add('tip', 'Typography', file.name, 'Heading levels are skipped', 'Go from h1 to h2 to h3 without jumps.');
  }
}

function duplicates(files, add) {
  const seen = new Map();
  const reported = new Set();
  for (const file of files) {
    const lines = file.content.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && !/^(<\/|[}\])])/.test(l));
    for (let i = 0; i + 5 <= lines.length; i++) {
      const block = lines.slice(i, i + 5).join('\n');
      const first = seen.get(block);
      if (first && !reported.has(file.name) && !(first.file === file.name && i - first.at < 5)) {
        reported.add(file.name);
        add('warning', 'Duplicate code', file.name, `Repeated block, also in ${first.file}`, `Starts with "${lines[i].slice(0, 60)}". Move it into a function, class or loop.`);
      }
      if (!first) seen.set(block, { file: file.name, at: i });
    }
  }
}

export function review(files, add) {
  const css = files.filter((f) => f.name.endsWith('.css'));
  const js = files.filter((f) => f.name.endsWith('.js'));
  const html = files.filter((f) => f.name.endsWith('.html')).map((file) => ({ file, root: parseHtml(file.content) }));

  design(css, html, add);
  duplicates([...html.map((h) => h.file), ...css, ...js], add);

  const ids = new Set(html.flatMap((h) => h.root.querySelectorAll('[id]').map((e) => e.getAttribute('id'))));
  for (const file of js) {
    for (const [, byId, bySelector] of file.content.matchAll(/getElementById\(\s*['"]([\w-]+)['"]|querySelector\(\s*['"]#([\w-]+)['"]/g)) {
      const id = byId ?? bySelector;
      if (html.length && !ids.has(id) && !file.content.includes(`id="${id}"`) && !file.content.includes(`.id = '${id}'`)) {
        add('error', 'Bugs', file.name, `No element has the id "${id}"`, 'The script gets null here. Fix the id in the HTML or in the script.');
      }
    }
    if (/console\.log\(/.test(file.content)) add('tip', 'Readability', file.name, 'console.log left in the code', 'Remove debugging output before submitting.');
    if (/[^=!]==[^=]/.test(file.content)) add('tip', 'Bugs', file.name, 'Loose equality (==)', 'Use === so types are not converted by surprise.');
    const names = [...file.content.matchAll(/\b(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
    if (names.some((n) => /^[a-z]+_[a-z]/.test(n)) && names.some((n) => /^[a-z]+[A-Z]/.test(n))) add('tip', 'Naming', file.name, 'Mixed naming styles', 'Use camelCase for every variable and function.');
    const short = [...new Set(names.filter((n) => n.length === 1 && !'ijkxye_'.includes(n)))];
    if (short.length) add('tip', 'Naming', file.name, `Unclear names: ${short.join(', ')}`, 'Name things after what they hold.');
    if (/\.value\b/.test(file.content) && !html.some((h) => h.root.querySelector('[required]')) && !/\.trim\(|checkValidity|isNaN|Number\.isFinite|!\s*\w+(\.value)?\s*\)|===?\s*['"]['"]|\.length\b|required/.test(file.content)) {
      add('warning', 'Validation', file.name, 'Input is used without being checked', 'Check for empty or invalid values before using them.');
    }
  }
  for (const { file, root } of html) {
    if (root.querySelectorAll('input[type="email"], input[type="password"]').some((i) => i.getAttribute('required') === undefined)) add('tip', 'Validation', file.name, 'E-mail or password field is not required', 'Add the required attribute.');
    if (root.querySelectorAll('input').some((i) => !i.getAttribute('type'))) add('tip', 'Validation', file.name, 'Input without a type', 'Set type="text", "email", "number" and so on.');
    if (root.querySelectorAll('[style]').length > 3) add('tip', 'Organisation', file.name, 'Many inline styles', 'Move styles into a .css file.');
    if (root.querySelectorAll('script:not([src]), style').some((e) => e.text.split('\n').length > 20)) add('tip', 'Organisation', file.name, 'Large script or style inside the HTML', 'Move it into its own file.');
  }
  for (const file of [...js, ...css]) {
    if (file.content.split('\n').some((l) => l.length > 160)) add('tip', 'Readability', file.name, 'Very long lines', 'Press Format to wrap them.');
  }
  if (!files.some((f) => /readme\.md$/i.test(f.name))) add('tip', 'Organisation', '', 'No README', 'Use "Write README" in the AI panel before submitting.');
}
