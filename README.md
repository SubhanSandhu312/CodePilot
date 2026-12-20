<div align="center">

# `</>` CodePilot Web

### Write web pages, run them, and understand why they work.

A browser code editor for students and beginners, with a live preview, an AI tutor beside your files, lessons, videos and coding challenges.

![React](https://img.shields.io/badge/React-19-6d4aff?style=for-the-badge&logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-3aa8ff?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-17142b?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-6d4aff?style=for-the-badge&logo=mongodb&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Bootstrap-3aa8ff?style=for-the-badge&logo=vite&logoColor=white)

**The MERN stack, built by team Noob Squad for Web Technologies at the Institute of Space Technology.**

</div>

---

## Highlights

| | |
| --- | --- |
| **A real editor** | Monaco (the VS Code editor) with tabs, file explorer, formatting, themes and a sandboxed live preview with console. |
| **AI tutor** | Explain code, fix errors, generate a website, write a README. AI edits show a diff you accept, reject or undo. |
| **Learn** | 35+ lessons across HTML, CSS, JavaScript, Bootstrap, React, Git and full-stack MERN, each with a runnable example, a quiz and a related video. |
| **Practice** | Coding challenges with automatic tests and AI hints. |
| **Never lose work** | Autosave, named versions, restore, share links and live co-editing. |
| **Community** | Publish projects to a public gallery and copy others to learn from them. |

## Features

- **Accounts:** register, sign in, remember me, password reset, profile picture, roles, optional Google sign-in.
- **Projects:** templates, folders, favorites, search, sort, duplicate, ZIP export, autosave.
- **Editor:** Monaco, file explorer, tabs, formatting, themes, resizable layout.
- **Preview:** sandboxed, with console, error messages and screen sizes.
- **AI that edits your files:** ask for a change, view the diff, then accept, reject or undo it.
- **AI help:** explain, fix, optimize, comment, chat, website generator, README writer, hints.
- **Review panel:** "Review my project" (rule-based report with a checklist and download) and "Design critic" (contrast, spacing, typography, navigation, mobile, accessibility).
- **Error detective:** the Investigate button on a console error explains it in plain words and can preview a fix.
- **Explain my website:** click an element in the preview to see its HTML line, CSS rules and event handlers, then ask about it.
- **Multi-agent AI coding:** "Edit files" runs a team built with LangGraph. A **Planner** makes a plan, the **Coder** writes the change, a **Tester** checks syntax and file references without using AI, a **Reviewer** approves or sends it back, and a **Tutor** explains the result. Coder and Reviewer loop (up to `AGENT_MAX_ROUNDS`, default 3) until the review passes. Each answer has an expandable log of what every agent did.
- **Drag to code:** in the preview, turn on the move tool, drag an element, and choose "Update code". CodePilot writes the matching CSS (or inline style) into your files; Undo puts the element back.
- **Admin portal** at `/admin`, locked behind its own password (`ADMIN_PASSWORD`, default `admin123`): overview, AI agent keys and health, users, content moderation, challenges.
- **Learning centre, challenges and dashboard.**

To save AI tokens, reviews and error explanations run without AI, element questions send only that element's code, small edits return only the changed lines, reply length is capped, and a repeated question is answered from memory for ten minutes.

## Tech stack

| Layer | Tools |
| --- | --- |
| Front end | React 19, React Router, Vite, Bootstrap 5 (utilities), Monaco, Yjs, Socket.IO client, lucide-react |
| Back end | Node.js 22, Express 5, Socket.IO, Zod, JWT in cookies, bcrypt, Helmet, rate limiting |
| Database | MongoDB with Mongoose |
| AI | Gemini, Anthropic or any OpenAI-compatible service, with an optional backup |

## Project structure

```text
codepilot-web/
├── client/            React app (Vite)
│   └── src/
│       ├── pages/       Landing, Dashboard, Editor, Learn, Challenges, Gallery, Admin ...
│       ├── components/  Shell, Preview, Code, Markdown, shared UI
│       └── editor/      AI panel, file tree, versions, health panel ...
├── server/            Express API
│   ├── src/
│   │   ├── routes/      auth, projects, versions, share, ai, learn, dashboard, admin
│   │   ├── models/      User, Project (Mongoose)
│   │   ├── services/    ai, collab, review, analyze, mailer ...
│   │   └── data/        lessons, challenges, templates
│   ├── scripts/         seed.js, make-admin.js
│   └── tests/           API tests
└── package.json       npm workspaces (client + server)
```

## Run it

You need Node.js 22 or newer and MongoDB running on your computer.

```powershell
npm install
```

```powershell
Copy-Item server/.env.example server/.env
```

```powershell
npm run dev
```

Open http://localhost:5173. The API runs on port 5000.

Set `JWT_SECRET` in `server/.env` to 32 or more random characters, otherwise everyone is
signed out each time the server restarts. Run the `Copy-Item` step only once, because it
overwrites an existing `.env`.

### Demo accounts

```powershell
node server/scripts/seed.js
```

This creates `student@codepilot.test` and `admin@codepilot.test`. Their password is in
`server/scripts/seed.js`. Use them on your own computer only.

To make your own account an administrator:

```powershell
npm run make-admin -w server -- you@example.com
```

## Settings in `server/.env`

| Setting | Needed for |
| --- | --- |
| `MONGODB_URI` | The database. The default is a local one. |
| `JWT_SECRET` | Sign-in sessions. Required in production. |
| `CLIENT_URL` | Links in password reset messages. |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | All AI features. Provider is `gemini`, `anthropic` or `openai`. |
| `AI_BACKUP_PROVIDER`, `AI_BACKUP_API_KEY`, `AI_BACKUP_MODEL`, `AI_BACKUP_BASE_URL` | Optional second AI service, used when the first one fails. |
| `GEMINI_KEY_PLANNER`, `GEMINI_KEY_CODER`, `GEMINI_KEY_REVIEWER`, `GEMINI_KEY_TUTOR` | One Gemini key per agent. An agent whose key fails tries the other keys, then OpenRouter. `GEMINI_KEY_TUTOR` falls back to `AI_API_KEY`. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL` | Last-resort backup for every agent. Falls back to the `AI_BACKUP_*` settings. |
| `AGENT_MAX_ROUNDS` | Most coder/reviewer rounds per request (1 to 5, default 3). |
| `ADMIN_PASSWORD` | Password for the admin portal at `/admin`. Defaults to `admin123`; change it before deploying. |
| `SMTP_URL`, `MAIL_FROM` | Sending reset e-mails. Without it, the link is printed in the server console. |
| `GOOGLE_CLIENT_ID` | The optional "Sign in with Google" button. |

For OpenRouter use `AI_PROVIDER=openai`, `AI_BASE_URL=https://openrouter.ai/api/v1` and
`AI_MODEL=openrouter/free`. Free models can take more than a minute to answer.

Without an AI key everything else works and the app says that AI is off.
Keys stay on the server and are never sent to the browser. Never commit `.env`.

## Test and build

```powershell
npm test
```

```powershell
npm run build
```

The tests need MongoDB. They use a separate `codepilot_test` database and delete it afterwards.

For production, build first, then start the server with `NODE_ENV=production`,
`JWT_SECRET`, `MONGODB_URI` and `CLIENT_URL` set. It serves the built front end itself.


---

## Known limits

- Free AI services are sometimes slow or busy. Ask one question before a demonstration.
- Google sign-in and e-mail sending have not been tried with real credentials.
- Challenge tests run in the browser, so a determined student could fake a pass. They are
  for practice, not grading.
- An endless loop typed into the live preview can freeze the tab. Turn off "Auto" while
  writing loops.
- The Bootstrap and React lessons load those libraries from the internet.
- `npm audit` reports the sanitizer library bundled by the Monaco editor. The offered fix
  downgrades the editor, so it has not been applied.

## Differences from the proposal

- Styling uses Bootstrap 5 (reset and utility classes, loaded through Sass) plus a small hand-written design system in `client/src/index.css`.
- The preview sandbox also allows forms and alerts (`allow-forms allow-modals`). It still
  has no `allow-same-origin`, so user code cannot reach the signed-in session.

<div align="center">

Made by **Noob Squad** · Institute of Space Technology

</div>
