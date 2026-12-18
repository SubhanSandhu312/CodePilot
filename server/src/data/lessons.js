const lesson = (id, title, body, example, question, options, answer, extra = {}) => ({ id, title, body, example: { 'index.html': example }, quiz: { question, options, answer }, ...extra });
// Videos are checked to exist (YouTube oEmbed) and come from well-known teaching channels.
const yt = (id, title, channel) => ({ id, title, channel });

const bootstrapLink = '<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">';
const reactPage = (imports, code) => `<div id="root"></div>
<script type="module">
  import React${imports} from "https://esm.sh/react@19";
  import { createRoot } from "https://esm.sh/react-dom@19/client";
  import htm from "https://esm.sh/htm@3";
  const html = htm.bind(React.createElement);

${code}
</script>
`;

export const topics = [
  {
    id: 'html', title: 'HTML fundamentals', lessons: [
      lesson('html-structure', 'Page structure', 'HTML describes what is on a page. Every document has a `<head>` for information about the page and a `<body>` for what people see. Elements nest inside each other like boxes.', '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <title>My page</title>\n</head>\n<body>\n  <h1>Hello</h1>\n  <p>This is a paragraph.</p>\n</body>\n</html>\n', 'Where does visible content go?', ['In <head>', 'In <body>', 'In <title>'], 1),
      lesson('html-semantic', 'Semantic elements', 'Elements such as `<header>`, `<nav>`, `<main>`, `<article>` and `<footer>` say what a part of the page is for. Screen readers and search engines use them.', '<header><h1>News</h1></header>\n<main>\n  <article><h2>Story</h2><p>Text.</p></article>\n</main>\n<footer>Contact us</footer>\n', 'Which element holds the main content?', ['<div>', '<main>', '<section id="main">'], 1),
      lesson('html-forms', 'Forms and labels', 'A form collects input. Give every field a `<label>` whose `for` matches the field `id`, so clicking the label focuses the field.', '<form>\n  <label for="name">Name</label>\n  <input id="name" required>\n  <button>Send</button>\n</form>\n', 'What connects a label to a field?', ['for and id', 'name and class', 'type and value'], 0),
    ],
  },
  {
    id: 'css', title: 'CSS fundamentals', lessons: [
      lesson('css-selectors', 'Selectors', 'A rule is a selector and a block of declarations. `p` selects elements, `.note` selects a class and `#top` selects one id. More specific selectors win.', '<style>\n  p { color: #555; }\n  .note { background: #fff3c4; }\n</style>\n<p>Plain</p>\n<p class="note">Note</p>\n', 'How do you select the class "card"?', ['#card', '.card', 'card'], 1),
      lesson('css-box', 'The box model', 'Each element is a box: content, then padding, then border, then margin. `box-sizing: border-box` makes width include padding and border.', '<style>\n  div { box-sizing: border-box; width: 200px; padding: 20px; border: 4px solid; margin: 16px; }\n</style>\n<div>A box</div>\n', 'Which space is outside the border?', ['Padding', 'Margin', 'Content'], 1),
      lesson('css-flex', 'Flexbox', '`display: flex` places children in a row. `gap` spaces them, `justify-content` works along the row and `align-items` across it.', '<style>\n  nav { display: flex; gap: 1rem; justify-content: space-between; }\n</style>\n<nav><a>Home</a><a>About</a><a>Contact</a></nav>\n', 'Which property adds space between flex items?', ['gap', 'float', 'indent'], 0),
    ],
  },
  {
    id: 'js', title: 'JavaScript fundamentals', lessons: [
      lesson('js-variables', 'Variables and types', 'Use `const` for values that do not change and `let` for ones that do. Common types are strings, numbers, booleans, arrays and objects. Output appears in the console below the preview.', '<script>\n  const name = "Sara";\n  let score = 0;\n  score += 5;\n  console.log(name, score);\n</script>\n', 'Which keyword allows reassignment?', ['const', 'let', 'final'], 1),
      lesson('js-loops', 'Loops and arrays', 'A `for...of` loop visits every item. Array methods such as `map` and `filter` build new arrays from old ones.', '<script>\n  const marks = [70, 45, 90];\n  for (const mark of marks) console.log(mark);\n  console.log(marks.filter((m) => m >= 50));\n</script>\n', 'What does [1,2,3].map(n => n * 2) return?', ['[2,4,6]', '6', '[1,2,3,2]'], 0),
      lesson('js-dom', 'The DOM and events', '`document.querySelector` finds an element. `addEventListener` runs a function when something happens to it.', '<button>Count: 0</button>\n<script>\n  const button = document.querySelector("button");\n  let count = 0;\n  button.addEventListener("click", () => {\n    count += 1;\n    button.textContent = `Count: ${count}`;\n  });\n</script>\n', 'Which method reacts to a click?', ['onPress', 'addEventListener', 'querySelector'], 1),
    ],
  },
  {
    id: 'bootstrap', title: 'Bootstrap', lessons: [
      lesson('bs-grid', 'The grid', 'Bootstrap splits a row into 12 columns. `col-md-4` takes a third of the row on medium screens and the full row below that. The example loads Bootstrap from a CDN, so it needs an internet connection.', `${bootstrapLink}\n<div class="container">\n  <div class="row">\n    <div class="col-md-4 border">One</div>\n    <div class="col-md-4 border">Two</div>\n    <div class="col-md-4 border">Three</div>\n  </div>\n</div>\n`, 'How many columns make a full row?', ['10', '12', '16'], 1),
      lesson('bs-components', 'Components', 'Ready-made classes style common parts: `btn btn-primary` for buttons, `card` and `card-body` for panels.', `${bootstrapLink}\n<div class="card m-3" style="max-width: 18rem">\n  <div class="card-body">\n    <h5 class="card-title">Card</h5>\n    <button class="btn btn-primary">Open</button>\n  </div>\n</div>\n`, 'Which classes make a primary button?', ['button primary', 'btn btn-primary', 'bs-button'], 1),
    ],
  },
  {
    id: 'react', title: 'React basics', lessons: [
      lesson('react-components', 'Components and props', 'A component is a function that returns markup. Props are the values passed into it. The example loads React from a CDN and uses `htm` in place of JSX so it runs without a build step.', reactPage('', '  const Hello = ({ name }) => html`<h2>Hello ${name}</h2>`;\n  createRoot(document.getElementById("root")).render(html`<${Hello} name="Ali" />`);'), 'What are props?', ['Inputs to a component', 'CSS rules', 'Database fields'], 0),
      lesson('react-state', 'State', '`useState` gives a component memory. Calling the setter makes React render again with the new value.', reactPage(', { useState }', '  function Counter() {\n    const [count, setCount] = useState(0);\n    return html`<button onClick=${() => setCount(count + 1)}>${count}</button>`;\n  }\n  createRoot(document.getElementById("root")).render(html`<${Counter} />`);'), 'What happens when state is set?', ['The page reloads', 'The component renders again', 'Nothing until refresh'], 1),
    ],
  },
];


const find = (id) => topics.flatMap((t) => t.lessons).find((l) => l.id === id);
const addVideo = (id, video) => { find(id).video = video; };
const addTo = (topicId, ...lessons) => topics.find((t) => t.id === topicId).lessons.push(...lessons);
const walkthrough = { runnable: false, file: 'server.js' };

addVideo('html-structure', yt('UB1O30fR-EE', 'HTML Crash Course For Absolute Beginners', 'Traversy Media'));
addVideo('css-selectors', yt('yfoY53QXEnI', 'CSS Crash Course For Absolute Beginners', 'Traversy Media'));
addVideo('css-flex', yt('fYq5PXgSsbE', 'Learn Flexbox in 15 Minutes', 'Web Dev Simplified'));
addVideo('js-variables', yt('hdI2bqOjy3c', 'JavaScript Crash Course For Beginners', 'Traversy Media'));
addVideo('js-dom', yt('0ik6X4DJKCc', 'JavaScript DOM Crash Course - Part 1', 'Traversy Media'));
addVideo('bs-grid', yt('4sosXZsdy-s', 'Bootstrap 5 Crash Course', 'Traversy Media'));
addVideo('react-components', yt('LDB4uaJ87e0', 'React Crash Course', 'Traversy Media'));

addTo('html',
  lesson('html-media', 'Links, images and lists', 'Links use `<a href>`, images use `<img src alt>` and lists use `<ul>`/`<ol>` with `<li>` items. Always write `alt` text: it is read aloud and shown when the image fails.', '<h2>Favourite tools</h2>\n<ul>\n  <li><a href="https://developer.mozilla.org">MDN docs</a></li>\n  <li>Browser DevTools</li>\n</ul>\n<img alt="A grey square placeholder" width="120" height="60" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%2760%27%3E%3Crect width=%27120%27 height=%2760%27 fill=%27%23bbb%27/%3E%3C/svg%3E">\n', 'Which attribute describes an image for screen readers?', ['title', 'alt', 'src'], 1),
  lesson('html-tables', 'Tables', 'Use tables for data with rows and columns, never for page layout. `<th>` marks header cells, `<tr>` is a row and `<td>` is a data cell. `<thead>` and `<tbody>` group the parts.', '<style>td,th{border:1px solid #999;padding:4px 10px}table{border-collapse:collapse}</style>\n<table>\n  <thead><tr><th>Language</th><th>Used for</th></tr></thead>\n  <tbody>\n    <tr><td>HTML</td><td>Structure</td></tr>\n    <tr><td>CSS</td><td>Style</td></tr>\n  </tbody>\n</table>\n', 'Which tag makes a header cell?', ['<td>', '<th>', '<tr>'], 1),
  lesson('html-a11y', 'Accessibility basics', 'Accessible pages work for everyone, including people using screen readers or keyboards. Use real headings in order, real buttons, `alt` text, labels on fields and enough colour contrast. Native elements give you keyboard support for free.', '<button onclick="alert(\'Saved\')">Save</button>\n<!-- A div pretending to be a button is not focusable: -->\n<div onclick="alert(\'Saved\')">Save (bad)</div>\n<p>Press Tab: only the real button gets focus.</p>\n', 'Which is best for a clickable action?', ['<div onclick>', '<button>', '<span onclick>'], 1),
);
addTo('css',
  lesson('css-grid', 'CSS Grid', '`display: grid` lays out rows and columns together. `grid-template-columns: repeat(3, 1fr)` makes three equal columns and `gap` spaces them. Use Grid for page layouts and Flexbox for a single row or column.', '<style>\n  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }\n  .grid div { background: #ddd6ff; padding: 18px; text-align: center; border-radius: 8px; }\n</style>\n<div class="grid">\n  <div>1</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div>\n</div>\n', 'What does 1fr mean?', ['One pixel', 'One share of free space', 'One font size'], 1, { video: yt('9zBsdzdE4sM', 'Learn CSS Grid in 20 Minutes', 'Web Dev Simplified') }),
  lesson('css-responsive', 'Responsive design', 'A responsive page adapts to the screen. Media queries apply CSS only when a condition is true, such as `@media (max-width: 600px)`. Start with the small screen, then add rules for wider ones.', '<style>\n  .box { padding: 20px; color: white; background: #6d4aff; }\n  @media (max-width: 400px) { .box { background: #e11d48; } }\n</style>\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<div class="box">Resize the preview narrower than 400px.</div>\n', 'Which feature changes CSS by screen width?', ['Pseudo-class', 'Media query', 'Selector list'], 1),
  lesson('css-variables', 'CSS variables', 'Custom properties store a value once and reuse it: define `--brand: #6d4aff` on `:root`, use it with `var(--brand)`. Change one line to re-theme a whole site.', '<style>\n  :root { --brand: #6d4aff; --radius: 12px; }\n  button { background: var(--brand); color: #fff; border: 0; padding: 10px 16px; border-radius: var(--radius); }\n  h1 { color: var(--brand); }\n</style>\n<h1>Themed</h1>\n<button>Click</button>\n', 'How do you read a custom property?', ['--brand()', 'var(--brand)', '$brand'], 1),
  lesson('css-animation', 'Transitions and animations', '`transition` smooths a change, such as on hover. `@keyframes` describes an animation step by step and `animation` runs it. Keep motion short and subtle.', '<style>\n  .card { width: 120px; padding: 18px; background: #ece8ff; border-radius: 12px; transition: transform .25s; }\n  .card:hover { transform: translateY(-6px) rotate(-2deg); }\n  .dot { width: 20px; height: 20px; background: #6d4aff; border-radius: 50%; animation: pulse 1s infinite alternate; }\n  @keyframes pulse { to { transform: scale(1.6); opacity: .4; } }\n</style>\n<div class="card">Hover me</div><br><div class="dot"></div>\n', 'Which property smooths a hover change?', ['transition', 'display', 'position'], 0),
);
addTo('js',
  lesson('js-functions', 'Functions', 'A function packages code you can run again. Parameters are inputs and `return` gives back a result. Arrow functions are a short form: `const double = (n) => n * 2`.', '<pre id="out"></pre>\n<script>\n  function greet(name) { return "Hello, " + name + "!"; }\n  const double = (n) => n * 2;\n  out.textContent = greet("Sam") + "\\n" + double(21);\n</script>\n', 'What does return do?', ['Prints to the page', 'Sends a value back to the caller', 'Starts a loop'], 1),
  lesson('js-objects', 'Objects and JSON', 'An object groups named values: `{ name: "Ana", age: 20 }`. Read with `user.name`. `JSON.stringify` turns an object into text and `JSON.parse` turns it back, which is how data travels to and from servers.', '<pre id="out"></pre>\n<script>\n  const user = { name: "Ana", skills: ["HTML", "CSS"] };\n  const text = JSON.stringify(user);\n  out.textContent = text + "\\n" + JSON.parse(text).skills.length + " skills";\n</script>\n', 'Which turns an object into a JSON string?', ['JSON.parse', 'JSON.stringify', 'Object.keys'], 1),
  lesson('js-es6', 'Modern JavaScript (ES6)', 'Template literals put values in text with `${}`. Destructuring pulls values out of objects or arrays. The spread operator `...` copies or merges them. These appear in almost every modern codebase.', '<pre id="out"></pre>\n<script>\n  const user = { name: "Ana", city: "Lahore" };\n  const { name, city } = user;\n  const more = { ...user, role: "student" };\n  out.textContent = `${name} lives in ${city}\\n` + JSON.stringify(more);\n</script>\n', 'What does { ...user, role: "x" } do?', ['Deletes user', 'Copies user and adds role', 'Loops over user'], 1, { video: yt('NCwa_xi0Uuc', 'ES6 Tutorial: Learn Modern JavaScript in 1 Hour', 'Programming with Mosh') }),
  lesson('js-async', 'Promises and async/await', 'Some work takes time, such as network requests. A Promise stands for a future value. `await` pauses an `async` function until the promise settles, so asynchronous code reads like normal code. Use `try/catch` for errors.', '<pre id="out">Loading…</pre>\n<script>\n  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\n  async function load() {\n    await wait(800); // pretend this is fetch("/api/data")\n    return { message: "Data arrived" };\n  }\n  load().then((d) => (out.textContent = d.message));\n</script>\n', 'What does await do inside an async function?', ['Pauses until the promise settles', 'Makes code run faster', 'Creates a loop'], 0, { video: yt('PoRJizFvM7s', 'Async JS Crash Course - Callbacks, Promises, Async Await', 'Traversy Media') }),
  lesson('js-storage', 'Saving data in the browser', '`localStorage` keeps small pieces of text in the browser, even after a reload. Store objects with `JSON.stringify` and read them with `JSON.parse`.', '<input id="note" placeholder="Type a note">\n<button id="save">Save</button>\n<p id="out"></p>\n<script>\n  out.textContent = "Saved: " + (localStorage.getItem("note") || "nothing yet");\n  save.onclick = () => { localStorage.setItem("note", note.value); out.textContent = "Saved: " + note.value; };\n</script>\n', 'localStorage can store…', ['Only strings', 'Any object directly', 'Files'], 0),
);
addTo('bootstrap',
  lesson('bs-forms', 'Forms', 'Bootstrap styles inputs with `form-control`, labels with `form-label` and groups with `mb-3` spacing. Add `form-check` for checkboxes.', bootstrapLink + '\n<form class="p-3" style="max-width:320px">\n  <div class="mb-3"><label class="form-label" for="e">Email</label><input id="e" type="email" class="form-control"></div>\n  <div class="form-check mb-3"><input id="c" type="checkbox" class="form-check-input"><label class="form-check-label" for="c">Remember me</label></div>\n  <button class="btn btn-primary">Sign in</button>\n</form>\n', 'Which class styles a text input?', ['form-control', 'input-box', 'btn-input'], 0),
  lesson('bs-navbar', 'Navbar and utilities', 'A `navbar` with `navbar-expand-lg` collapses on small screens. Utility classes such as `d-flex`, `gap-2`, `text-center` and `shadow` replace much hand-written CSS.', bootstrapLink + '\n<nav class="navbar navbar-dark bg-dark px-3">\n  <span class="navbar-brand">CodePilot</span>\n  <div class="d-flex gap-2"><a class="btn btn-outline-light btn-sm" href="#">Docs</a><a class="btn btn-primary btn-sm" href="#">Sign up</a></div>\n</nav>\n<p class="text-center text-muted mt-4">Utilities: d-flex, gap-2, mt-4</p>\n', 'Which class makes a flex container?', ['flex-box', 'd-flex', 'row-flex'], 1),
);
addTo('react',
  lesson('react-lists', 'Lists and keys', 'Turn an array into elements with `map`. Give each item a stable `key` (such as an id) so React can track it when the list changes.', reactPage('', '  const skills = [{ id: 1, name: "HTML" }, { id: 2, name: "CSS" }, { id: 3, name: "React" }];\n  function App() {\n    return html`<ul>${skills.map((s) => html`<li key=${s.id}>${s.name}</li>`)}</ul>`;\n  }\n  createRoot(document.getElementById("root")).render(html`<${App} />`);'), 'Why give list items a key?', ['For styling', 'So React can track items', 'To sort them'], 1),
  lesson('react-effects', 'Effects', '`useEffect` runs code after rendering, for timers, subscriptions or fetching data. Return a cleanup function to stop the timer when the component goes away. The dependency array controls when it re-runs.', reactPage(', { useEffect, useState }', '  function Clock() {\n    const [seconds, setSeconds] = useState(0);\n    useEffect(() => {\n      const id = setInterval(() => setSeconds((s) => s + 1), 1000);\n      return () => clearInterval(id);\n    }, []);\n    return html`<p>Seconds open: ${seconds}</p>`;\n  }\n  createRoot(document.getElementById("root")).render(html`<${Clock} />`);'), 'What does an empty dependency array [] mean?', ['Run after every render', 'Run once after the first render', 'Never run'], 1),
);

topics.push(
  {
    id: 'git', title: 'Git and GitHub', lessons: [
      lesson('git-basics', 'Commits and history', 'Git records snapshots of your project called commits. `git init` starts a repository, `git add` chooses changes and `git commit -m "message"` saves them. `git log` shows the history. Commit often with clear messages.', '# Run these in a terminal inside your project folder\ngit init\ngit add .\ngit commit -m "Add landing page"\ngit log --oneline\n\n# Send it to GitHub\ngit remote add origin https://github.com/you/project.git\ngit push -u origin main\n', 'Which command saves a snapshot?', ['git push', 'git commit', 'git init'], 1, { runnable: false, file: 'commands.sh', video: yt('SWYqp7iY_Tc', 'Git & GitHub Crash Course For Beginners', 'Traversy Media') }),
      lesson('git-branches', 'Branches and pull requests', 'A branch is a safe copy to try work on. Create one with `git switch -c feature`, merge it back when done, or open a pull request on GitHub so teammates can review first.', '# Work on a feature without touching main\ngit switch -c add-login\n# ...edit files...\ngit add .\ngit commit -m "Add login form"\ngit push -u origin add-login\n# Open a pull request on GitHub, then merge it\ngit switch main\ngit pull\n', 'Why use a branch?', ['To delete history', 'To work safely apart from main', 'To rename files'], 1, { runnable: false, file: 'commands.sh' }),
    ],
  },
  {
    id: 'node', title: 'Node.js and Express', lessons: [
      lesson('node-basics', 'Node.js basics', 'Node.js runs JavaScript outside the browser. You get modules, the file system and network access. Run a file with `node app.js` and install packages with `npm install`.', 'import { readFile } from "node:fs/promises";\n\nconst text = await readFile("notes.txt", "utf8");\nconsole.log(text.toUpperCase());\n\n// run with:  node server.js\n', 'What does npm install do?', ['Runs a file', 'Downloads packages', 'Starts a database'], 1, { ...walkthrough, video: yt('fBNz5xF-Kx4', 'Node.js Crash Course', 'Traversy Media') }),
      lesson('express-routes', 'Express routes and middleware', 'Express maps a method and URL to a function: `app.get("/api/users", handler)`. Middleware such as `express.json()` runs before handlers and prepares the request. Send results with `res.json()`.', 'import express from "express";\nconst app = express();\napp.use(express.json());\n\nconst todos = [{ id: 1, text: "Learn Express" }];\n\napp.get("/api/todos", (req, res) => res.json(todos));\napp.post("/api/todos", (req, res) => {\n  const todo = { id: todos.length + 1, text: req.body.text };\n  todos.push(todo);\n  res.status(201).json(todo);\n});\n\napp.listen(3000, () => console.log("http://localhost:3000"));\n', 'Which method reads data without changing it?', ['GET', 'POST', 'DELETE'], 0, { ...walkthrough, video: yt('CnH3kAXSrmU', 'Express Crash Course', 'Traversy Media') }),
      lesson('rest-api', 'Designing a REST API', 'A REST API uses nouns for URLs and HTTP methods for actions: GET reads, POST creates, PUT/PATCH updates and DELETE removes. Reply with clear status codes: 200 OK, 201 Created, 400 bad input, 401 not signed in, 404 not found.', '// Good: nouns + methods\n// GET    /api/projects        list\n// POST   /api/projects        create\n// GET    /api/projects/:id    read one\n// PATCH  /api/projects/:id    update\n// DELETE /api/projects/:id    remove\n\napp.get("/api/projects/:id", async (req, res) => {\n  const project = await Project.findById(req.params.id);\n  if (!project) return res.status(404).json({ error: "Not found" });\n  res.json(project);\n});\n', 'Which status means a resource was created?', ['200', '201', '404'], 1, walkthrough),
    ],
  },
  {
    id: 'mongo', title: 'MongoDB and Mongoose', lessons: [
      lesson('mongo-basics', 'MongoDB basics', 'MongoDB stores documents (JSON-like objects) in collections instead of rows in tables. You can insert, find, update and delete documents, and each gets a unique `_id`.', '// In mongosh\nuse codepilot\ndb.users.insertOne({ name: "Ana", role: "student" })\ndb.users.find({ role: "student" })\ndb.users.updateOne({ name: "Ana" }, { $set: { role: "admin" } })\ndb.users.deleteOne({ name: "Ana" })\n', 'MongoDB stores data as…', ['Rows in tables', 'Documents in collections', 'CSS files'], 1, { ...walkthrough, video: yt('ofme2o29ngU', 'MongoDB Crash Course', 'Web Dev Simplified') }),
      lesson('mongoose-models', 'Mongoose models', 'Mongoose adds a schema to MongoDB: it validates fields and gives you easy methods such as `find`, `create` and `save`. Define the shape once in a model and use it in your routes.', 'import mongoose from "mongoose";\n\nconst projectSchema = new mongoose.Schema({\n  name: { type: String, required: true, maxlength: 60 },\n  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },\n  files: [{ name: String, content: String }],\n}, { timestamps: true });\n\nexport const Project = mongoose.model("Project", projectSchema);\n\nawait Project.create({ name: "Portfolio" });\nconst mine = await Project.find({ owner: userId });\n', 'What does a Mongoose schema do?', ['Styles the page', 'Defines and validates document shape', 'Starts the server'], 1, { ...walkthrough, video: yt('DZBGEVgL2eE', 'Mongoose Crash Course', 'Web Dev Simplified') }),
    ],
  },
  {
    id: 'mern', title: 'Full-stack MERN', lessons: [
      lesson('mern-overview', 'How the MERN stack fits together', 'MERN is MongoDB, Express, React and Node.js. React runs in the browser and calls your Express API with `fetch`. Express runs on Node.js, checks the request and talks to MongoDB. Data flows: React, then API, then database, and back.', '// React (browser)\nconst res = await fetch("/api/projects", { credentials: "include" });\nconst projects = await res.json();\n\n// Express (server)\napp.get("/api/projects", requireUser, async (req, res) => {\n  res.json(await Project.find({ owner: req.user._id }));\n});\n\n// MongoDB stores the documents\n', 'Which part runs in the browser?', ['Express', 'React', 'MongoDB'], 1, walkthrough),
      lesson('jwt-auth', 'Sign-in with tokens and cookies', 'After login the server proves who you are with a signed token (JWT) kept in an httpOnly cookie, which JavaScript cannot read. Passwords are never stored: hash them with bcrypt. Check the token on every protected route.', 'import bcrypt from "bcryptjs";\nimport jwt from "jsonwebtoken";\n\nconst hash = await bcrypt.hash(password, 12);          // on sign-up\nconst ok = await bcrypt.compare(password, user.hash);   // on login\n\nconst token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });\nres.cookie("token", token, { httpOnly: true, sameSite: "lax" });\n', 'Why use an httpOnly cookie?', ['Scripts cannot read it', 'It is faster', 'It never expires'], 0, { ...walkthrough, video: yt('7Q17ubqLfaM', 'What Is JWT and Why Should You Use JWT', 'Web Dev Simplified') }),
      lesson('deploy-basics', 'Environment variables and deploying', 'Secrets such as database URLs and JWT keys live in environment variables, never in Git. Put them in a `.env` file, add it to `.gitignore` and set the same names on your host. Build the React app, then serve it from Express or a static host.', '# .env  (never commit this file)\nMONGO_URI=mongodb://localhost:27017/codepilot\nJWT_SECRET=replace-with-a-long-random-string\n\n# .gitignore\nnode_modules\n.env\n\n// read it in Node\nconst uri = process.env.MONGO_URI;\n', 'Where should secrets live?', ['In the Git repo', 'In environment variables', 'In the React code'], 1, walkthrough),
    ],
  },
);

// More verified videos (checked live via YouTube oEmbed).
addVideo('html-forms', yt('kUMe1FH4CHE', 'Learn HTML – Full Tutorial for Beginners', 'freeCodeCamp.org'));
addVideo('html-semantic', yt('kUMe1FH4CHE', 'Learn HTML – Full Tutorial for Beginners', 'freeCodeCamp.org'));
addVideo('html-media', yt('kUMe1FH4CHE', 'Learn HTML – Full Tutorial for Beginners', 'freeCodeCamp.org'));
addVideo('html-tables', yt('kUMe1FH4CHE', 'Learn HTML – Full Tutorial for Beginners', 'freeCodeCamp.org'));
addVideo('css-box', yt('mU6anWqZJcc', 'Learn HTML5 and CSS3 From Scratch - Full Course', 'freeCodeCamp.org'));
addVideo('css-responsive', yt('mU6anWqZJcc', 'Learn HTML5 and CSS3 From Scratch - Full Course', 'freeCodeCamp.org'));
addVideo('js-loops', yt('hdI2bqOjy3c', 'JavaScript Crash Course For Beginners', 'Traversy Media'));
addVideo('js-functions', yt('N8ap4k_1QEQ', 'JavaScript Functions', 'Programming with Mosh'));
addVideo('js-objects', yt('PkZNo7MFNFg', 'Learn JavaScript - Full Course for Beginners', 'freeCodeCamp.org'));
addVideo('bs-components', yt('Jyvffr3aCp0', 'Bootstrap 5 Crash Course', 'Web Dev Simplified'));
addVideo('bs-forms', yt('Jyvffr3aCp0', 'Bootstrap 5 Crash Course', 'Web Dev Simplified'));
addVideo('bs-navbar', yt('Jyvffr3aCp0', 'Bootstrap 5 Crash Course', 'Web Dev Simplified'));
addVideo('react-state', yt('O6P86uwfdR0', 'Learn useState In 15 Minutes - React Hooks Explained', 'Web Dev Simplified'));
addVideo('react-effects', yt('TNhaISOUy6Q', '10 React Hooks Explained // Plus Build your own from Scratch', 'Fireship'));
addVideo('react-lists', yt('SqcY0GlETPk', 'React Tutorial for Beginners', 'Programming with Mosh'));
addVideo('rest-api', yt('Oe421EPjeBE', 'Node.js and Express.js - Full Course', 'freeCodeCamp.org'));
addVideo('mern-overview', yt('7CqJlxBYj-M', 'Learn the MERN Stack - Full Tutorial (MongoDB, Express, React, Node.js)', 'freeCodeCamp.org'));
addVideo('deploy-basics', yt('7CqJlxBYj-M', 'Learn the MERN Stack - Full Tutorial (MongoDB, Express, React, Node.js)', 'freeCodeCamp.org'));

export const lessonIds = new Set(topics.flatMap((t) => t.lessons.map((l) => l.id)));
