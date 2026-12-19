import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeMove, mergeTransform, planMove, setDeclarations } from './moveCode.js';

const html = '<!DOCTYPE html>\n<html><head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <h1 id="title">Hi</h1>\n  <button class="btn">A</button>\n  <button class="btn">B</button>\n  <p style="color: red">text</p>\n  <div id="box" class="box"></div>\n</body></html>\n';
const css = 'body { margin: 0; }\n\n#title {\n  color: blue;\n}\n\n.btn { padding: 4px; }\n\n@media (max-width: 600px) {\n  #title { color: green; }\n}\n\n.box { position: absolute; left: 10px; top: 20px; }\n';
const files = [{ name: 'index.html', content: html }, { name: 'style.css', content: css }];
const move = (extra) => ({ tag: 'h1', id: '', classes: [], index: 0, inline: null, rules: [], dx: 0, dy: 0, method: 'translate', from: { left: 0, top: 0, right: 0, bottom: 0 }, ...extra });
const edited = (plan, name) => plan.changes.find((c) => c.name === name).content;

test('describes a move in words', () => {
  assert.equal(describeMove({ dx: 48, dy: 0 }), '48px right');
  assert.equal(describeMove({ dx: -5, dy: 12 }), '5px left, 12px down');
});

test('adds up translates and keeps other transforms', () => {
  assert.equal(mergeTransform(undefined, 30, 0), 'translateX(30px)');
  assert.equal(mergeTransform('translateX(10px) rotate(5deg)', 30, 4), 'translate(40px, 4px) rotate(5deg)');
  assert.equal(mergeTransform('translate(10px, 10px)', -10, -10), 'none');
});

test('adds or replaces declarations while keeping the file layout', () => {
  assert.equal(setDeclarations('\n  color: blue;\n', [['transform', 'x']]), '\n  color: blue;\n  transform: x;\n');
  assert.equal(setDeclarations(' padding: 4px; ', [['transform', 'x']]), ' padding: 4px; transform: x; ');
  assert.equal(setDeclarations(' left: 1px; ', [['left', '5px']]), ' left: 5px; ');
  assert.equal(setDeclarations('margin-left: 1px', [['left', '5px']], { inline: true }), 'margin-left: 1px; left: 5px;');
});

test('edits the rule that styles only this element, not the one in @media', () => {
  const rules = [{ file: 'style.css', media: '', selector: '#title', count: 1 }];
  const plan = planMove(files, move({ id: 'title', rules, dx: 40 }), 'index.html');
  assert.ok(plan.ok);
  assert.equal(edited(plan, 'style.css'), css.replace('color: blue;\n}', 'color: blue;\n  transform: translateX(40px);\n}'));
  assert.match(plan.summary, /transform: translateX\(40px\) in style\.css/);
});

test('a class shared by several elements gets its own #id rule or inline style', () => {
  const shared = [{ file: 'style.css', media: '', selector: '.btn', count: 2 }];
  const plan = planMove(files, move({ tag: 'button', classes: ['btn'], index: 1, rules: shared, dx: -20 }), 'index.html');
  assert.ok(plan.ok);
  const page = edited(plan, 'index.html');
  assert.ok(page.includes('<button class="btn" style="transform: translateX(-20px);">B</button>'));
  assert.ok(page.includes('<button class="btn">A</button>'), 'the other button is untouched');
  assert.equal(plan.changes.length, 1);
});

test('an element with an id but no rule gets a new #id rule', () => {
  const plan = planMove(files, move({ tag: 'div', id: 'box', classes: ['box'], rules: [{ file: 'style.css', media: '', selector: '.box', count: 1 }], dy: 15 }), 'index.html');
  // .box styles only this element, so that rule is edited.
  assert.ok(edited(plan, 'style.css').includes('.box { position: absolute; left: 10px; top: 20px; transform: translateY(15px); }'));
  const other = planMove(files, move({ tag: 'h1', id: 'title', rules: [], dx: 5 }), 'index.html');
  assert.ok(edited(other, 'style.css').endsWith('#title {\n  transform: translateX(5px);\n}\n'));
});

test('inline style attributes are edited in place', () => {
  const plan = planMove(files, move({ tag: 'p', inline: 'color: red', dx: 8, dy: 8 }), 'index.html');
  assert.ok(edited(plan, 'index.html').includes('<p style="color: red; transform: translate(8px, 8px);">'));
});

test('absolute elements move by left and top', () => {
  const rules = [{ file: 'style.css', media: '', selector: '.box', count: 1 }];
  const plan = planMove(files, move({ tag: 'div', id: 'box', rules, method: 'offset', dx: 30, dy: -5, from: { left: 10, top: 20, right: 0, bottom: 0 } }), 'index.html');
  assert.ok(edited(plan, 'style.css').includes('.box { position: absolute; left: 40px; top: 15px; }'));
});

test('elements made by a script cannot be traced', () => {
  const plan = planMove(files, move({ tag: 'span', index: 0, dx: 5 }), 'index.html');
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /JavaScript/);
});
