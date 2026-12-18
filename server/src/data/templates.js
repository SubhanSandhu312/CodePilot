const page = (title, body, { script = true } = {}) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
${body}${script ? '\n  <script src="script.js"></script>' : ''}
</body>
</html>
`;

const base = `* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  line-height: 1.6;
  color: #1c2126;
}
`;

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const templates = [
  { id: 'blank', name: 'Blank', description: 'One empty HTML file.', files: () => ({ 'index.html': '' }) },
  {
    id: 'html',
    name: 'HTML starter',
    description: 'A page with linked CSS and JavaScript.',
    files: (name) => ({
      'index.html': page(name, `  <main>\n    <h1>${name}</h1>\n    <p>Edit these files and watch the preview.</p>\n    <button id="greet" type="button">Say hello</button>\n  </main>`),
      'style.css': `${base}main { max-width: 40rem; margin: 3rem auto; padding: 0 1rem; }\n`,
      'script.js': `const button = document.querySelector('#greet');\n\nbutton.addEventListener('click', () => {\n  console.log('Hello from CodePilot');\n  button.textContent = 'Hello!';\n});\n`,
    }),
  },
  {
    id: 'portfolio',
    name: 'Portfolio website',
    description: 'Introduction, project cards and contact.',
    files: (name) => ({
      'index.html': page(name, `  <header>\n    <h1>${name}</h1>\n    <p>Web developer and student.</p>\n  </header>\n  <main>\n    <h2>Projects</h2>\n    <section class="grid">\n      <article><h3>Weather app</h3><p>Shows the forecast for any city.</p></article>\n      <article><h3>To-do list</h3><p>Keeps tasks in the browser.</p></article>\n      <article><h3>Quiz game</h3><p>Ten questions with a score.</p></article>\n    </section>\n    <h2>Contact</h2>\n    <p><a href="mailto:you@example.com">you@example.com</a></p>\n  </main>`, { script: false }),
      'style.css': `${base}header, main { max-width: 56rem; margin: 0 auto; padding: 2rem 1rem; }\n.grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }\narticle { border: 1px solid #d5d9de; border-radius: 6px; padding: 1rem; }\n`,
    }),
  },
  {
    id: 'landing',
    name: 'Landing page',
    description: 'A business page with a sign-up form.',
    files: (name) => ({
      'index.html': page(name, `  <nav><strong>${name}</strong><a href="#join">Join</a></nav>\n  <section class="hero">\n    <h1>Fresh coffee, delivered weekly</h1>\n    <p>Roasted on Monday, at your door by Friday.</p>\n  </section>\n  <form id="join">\n    <label for="email">E-mail</label>\n    <input id="email" type="email" required>\n    <button>Join the list</button>\n    <p id="status" role="status"></p>\n  </form>`),
      'style.css': `${base}nav { display: flex; justify-content: space-between; padding: 1rem 1.5rem; border-bottom: 1px solid #d5d9de; }\n.hero, form { max-width: 34rem; margin: 3rem auto; padding: 0 1rem; }\ninput, button { font: inherit; padding: 0.5rem 0.75rem; }\n`,
      'script.js': `document.querySelector('#join').addEventListener('submit', (event) => {\n  event.preventDefault();\n  document.querySelector('#status').textContent = 'Thanks, you are on the list.';\n});\n`,
    }),
  },
  {
    id: 'app',
    name: 'JavaScript app',
    description: 'An interactive to-do list.',
    files: (name) => ({
      'index.html': page(name, `  <main>\n    <h1>${name}</h1>\n    <form id="add">\n      <label for="task">New task</label>\n      <input id="task" required>\n      <button>Add</button>\n    </form>\n    <ul id="list"></ul>\n  </main>`),
      'style.css': `${base}main { max-width: 30rem; margin: 3rem auto; padding: 0 1rem; }\nli { cursor: pointer; }\nli.done { text-decoration: line-through; opacity: 0.6; }\n`,
      'script.js': `const form = document.querySelector('#add');\nconst input = document.querySelector('#task');\nconst list = document.querySelector('#list');\n\nform.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const item = document.createElement('li');\n  item.textContent = input.value;\n  item.addEventListener('click', () => item.classList.toggle('done'));\n  list.append(item);\n  form.reset();\n});\n`,
    }),
  },
];

export function templateFiles(id, projectName) {
  const template = templates.find((t) => t.id === id);
  return Object.entries(template.files(escapeHtml(projectName))).map(([name, content]) => ({ name, content }));
}
