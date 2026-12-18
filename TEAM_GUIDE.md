# Team guide

Who owns which part, following the proposal. Each member should be able to open their files
and explain them in the viva.

## Khadija Majeed: accounts and project management

- `server/src/routes/auth.js`, `middleware/auth.js`, `models/User.js`
- `server/src/routes/projects.js`, `services/access.js`
- `client/src/pages/Auth.jsx`, `Workspace.jsx`, `Dashboard.jsx`, `Settings.jsx`

Be ready to explain: why passwords are hashed with bcrypt, why the token is in an httpOnly
cookie, and how one user is stopped from opening another user's project.

## Muhammad Arslan: file explorer and editor tabs

- `client/src/pages/Editor.jsx`, `editor/FileTree.jsx`
- `client/src/components/Code.jsx`, `lib/monaco.js`, `lib/files.js`
- `server/src/services/files.js`

Be ready to explain: how tabs and the active file are tracked, and how files are stored
inside a project document.

## Ubaid Ur Rehman: live preview and saving

- `client/src/components/Preview.jsx`, `lib/preview.js`
- `client/src/editor/useProjectFiles.js`
- `server/src/routes/versions.js`, `services/collab.js`

Be ready to explain: how HTML, CSS and JavaScript are combined into one page, what the
iframe sandbox prevents, and when autosave runs.

## Muhammad Subhan Azhar (team lead): AI panel, AI backend and security

- `client/src/editor/AIPanel.jsx`, `editor/Proposal.jsx` (accept and reject), `pages/AIStudio.jsx`
- `server/src/routes/ai.js`, `services/ai.js`, `middleware/limit.js`

Be ready to explain: why the API key stays on the server, what is sent to the AI, and how
rate limiting works.

## Shared parts

Learning centre and challenges (`routes/learn.js`, `data/`), sharing and gallery
(`routes/share.js`), admin (`routes/admin.js`), review and design critic (`services/analyze.js`, `services/review.js`, `editor/HealthPanel.jsx`). Error detective (`lib/errors.js`, `editor/ErrorDetective.jsx`) and Explain my website (`lib/preview.js`, `lib/locate.js`, `editor/InspectPanel.jsx`) sit with the preview.
Split these among yourselves before the viva.

## Before a demonstration

1. Start MongoDB, then `npm run dev`.
2. Check that the AI key works by asking one question in the editor.
3. Create a project, break a line of JavaScript, and use "Fix with AI".
4. Save a version, change the code, restore it.
5. Open an edit link in a second browser and type in both.
