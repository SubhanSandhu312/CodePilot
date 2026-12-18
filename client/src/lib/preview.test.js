import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPreview, findPage } from './preview.js';
import { equal } from './equal.js';

const files = [
  { name: 'index.html', content: '<!DOCTYPE html><html><head><link rel="stylesheet" href="./style.css"><script src="app.js" defer></script></head><body><p>hi</p></body></html>' },
  { name: 'style.css', content: 'p { color: red; }' },
  { name: 'app.js', content: 'const s = "</script>"; const d = "$&";' },
];

test('inlines project files and keeps replacement characters literal', () => {
  const html = buildPreview(files);
  assert.ok(html.includes('p { color: red; }'));
  const src = html.match(/src="data:text\/javascript;charset=utf-8;name=app\.js,([^"]*)" defer/);
  assert.ok(src, 'the script keeps its attributes and is named');
  assert.equal(decodeURIComponent(src[1]), files[2].content);
  assert.ok(html.startsWith('<!DOCTYPE html><html><head><script>'), 'doctype stays first');
});

test('leaves external links alone and copes with no HTML file', () => {
  const external = '<script src="https://example.com/a.js"></script>';
  assert.ok(buildPreview([{ name: 'index.html', content: external }]).includes(external));
  assert.ok(buildPreview([{ name: 'a.js', content: 'console.log(1)' }]).includes('console.log(1)'));
  assert.equal(findPage(files, 'missing.html').name, 'index.html');
});

test('deep equality used by challenges', () => {
  assert.ok(equal({ a: [1, 2] }, { a: [1, 2] }));
  assert.ok(!equal([1], [1, 2]));
  assert.ok(!equal({}, []));
  assert.ok(!equal(1, '1'));
});

test('common errors are explained with their place', async () => {
  const { investigate } = await import('./errors.js');
  const report = investigate("Uncaught TypeError: Cannot read properties of null (reading 'x') (app.js line 2)", [
    { name: 'index.html', content: '<p id="a"></p>' },
    { name: 'app.js', content: "const b = document.getElementById('b');\nb.x.y();" },
  ]);
  assert.equal(report.file, 'app.js');
  assert.equal(report.line, 2);
  assert.match(report.cause, /id="b"/);
});
