import { equal } from './equal.js';

const show = (value) => (value === undefined ? 'undefined' : JSON.stringify(value));

/* JavaScript challenges run in a worker so that an infinite loop can be stopped. */
function runFunction(code, challenge) {
  const source = `
    ${equal.toString()}
    const show = ${show.toString()};
    onmessage = ({ data }) => {
      const logs = [];
      console.log = (...args) => logs.length < 50 && logs.push(args.map(show).join(' '));
      let fn;
      try {
        fn = new Function(data.code + '\\nreturn ' + data.name)();
      } catch (error) {
        postMessage({ results: data.tests.map((t) => ({ name: t.name, pass: false, detail: String(error) })), logs });
        return;
      }
      const results = data.tests.map((t) => {
        try {
          const got = fn(...structuredClone(t.args));
          const pass = equal(got, t.expected);
          return { name: t.name, pass, detail: pass ? '' : 'expected ' + show(t.expected) + ', got ' + show(got) };
        } catch (error) {
          return { name: t.name, pass: false, detail: String(error) };
        }
      });
      postMessage({ results, logs });
    };`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url);
  return new Promise((resolve) => {
    const finish = (outcome) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(outcome);
    };
    const stop = (detail) => finish({ results: challenge.tests.map((t) => ({ name: t.name, pass: false, detail })), logs: [] });
    const timer = setTimeout(() => stop('Took too long. Check for an endless loop.'), 4000);
    worker.onmessage = (e) => finish(e.data);
    worker.onerror = (e) => stop(e.message);
    worker.postMessage({ code, name: challenge.functionName, tests: challenge.tests });
  });
}

/* Page challenges run in a hidden sandboxed iframe and evaluate each check against the page. */
function runPage(code, challenge) {
  const checks = JSON.stringify(challenge.tests).replace(/</g, '\\u003c');
  const runner = `<script>addEventListener('load', async () => {
    const results = [];
    for (const t of ${checks}) {
      try {
        results.push({ name: t.name, pass: Boolean(await (0, eval)(t.check)), detail: '' });
      } catch (error) {
        results.push({ name: t.name, pass: false, detail: String(error) });
      }
    }
    parent.postMessage({ source: 'codepilot-tests', results }, '*');
  });</script>`;
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.style.cssText = 'position:fixed;left:-10000px;width:1024px;height:768px';
  frame.title = 'Test runner';
  return new Promise((resolve) => {
    const finish = (results) => {
      clearTimeout(timer);
      removeEventListener('message', receive);
      frame.remove();
      resolve({ results, logs: [] });
    };
    const receive = (e) => {
      if (e.source === frame.contentWindow && e.data?.source === 'codepilot-tests') finish(e.data.results);
    };
    const timer = setTimeout(() => finish(challenge.tests.map((t) => ({ name: t.name, pass: false, detail: 'Took too long' }))), 8000);
    addEventListener('message', receive);
    frame.srcdoc = runner + code;
    document.body.append(frame);
  });
}

export const runTests = (code, challenge) => (challenge.kind === 'js' ? runFunction(code, challenge) : runPage(code, challenge));
