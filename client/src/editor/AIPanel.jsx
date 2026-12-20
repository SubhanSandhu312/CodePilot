import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Form, Modal } from '../components/ui.jsx';
import Markdown from '../components/Markdown.jsx';
import Proposal from './Proposal.jsx';
import AgentTrace from './AgentTrace.jsx';
import { languageOf } from '../lib/files.js';

// Everything except "Explain" ends in file changes that the user reviews.
const QUICK = [
  ['Find bugs', (name) => `Find and fix the bugs in ${name}.`],
  ['Add comments', (name) => `Add short, useful comments to ${name} without changing what it does.`],
  ['Optimize', (name) => `Tidy and optimise ${name} without changing what it does.`],
];

/* Turns what the AI returned into reviewable changes, dropping files that stay the same. */
function proposal(files, current, deletes = []) {
  const find = (name) => current.find((f) => f.name.toLowerCase() === name.toLowerCase());
  return [
    ...files.map((f) => ({ name: find(f.name)?.name ?? f.name, before: find(f.name)?.content ?? null, after: f.content, state: 'pending' })),
    ...deletes.filter(find).map((name) => ({ name, before: find(name).content, after: null, state: 'pending' })),
  ].filter((c) => c.before !== c.after);
}

/**
 * `editor` gives access to the open file: current(), selection(), files(), insert(code), replace(code).
 * `onApply` writes accepted changes to the project.
 * `request` lets other parts of the screen start an action (Fix with AI).
 */
export default function AIPanel({ projectId, editor, onApply, request, onHandled }) {
  const { server, fail } = useApp();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [mode, setMode] = useState('edit');
  const [applying, setApplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [website, setWebsite] = useState(false);
  const end = useRef(null);
  const handled = useRef(null);

  useEffect(() => {
    api(`/ai/history/${projectId}`).then((d) => setMessages((m) => [...d.messages, ...m])).catch(fail);
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, busy]);

  const say = (message) => setMessages((m) => [...m, message]);

  const ask = async (action, question = '', label = question, { names, only, code: given } = {}) => {
    if (busy) return;
    const file = editor.current();
    const selection = editor.selection();
    const files = editor.files();
    // Sending just the files that matter keeps token use down.
    const sent = files.filter((f) => (!names || names.includes(f.name)) && (!only || only.test(f.name)));
    say({ role: 'user', content: label || `Explain: ${selection ? 'selection in ' : ''}${file?.name ?? ''}` });
    setBusy(action);
    try {
      const context = action === 'edit' && file && !names && !only ? `\n\n(The open file is ${file.name}.${selection ? ` The selected code is:\n${selection.slice(0, 2000)}` : ''})` : '';
      const asked = messages.filter((m) => m.role === 'user').slice(-4).map((m) => m.content.slice(0, 200)).join(' | ');
      const data = await api('/ai', {
        method: 'POST',
        body: {
          action,
          question: `${question}${context}${action === 'edit' && asked ? `\n\nEarlier requests in this chat, already handled: ${asked}` : ''}`.slice(0, 4000),
          projectId,
          code: action === 'edit' || action === 'docs' ? '' : (given ?? (selection || file?.content || '')).slice(0, 60_000),
          language: file ? languageOf(file.name) : '',
          files: action === 'explain' || given ? [] : sent,
          history: action === 'chat' ? messages.filter((m) => !m.failed).slice(-8).map(({ role, content }) => ({ role, content: content.slice(0, 20_000) })) : [],
        },
      });
      if (action === 'docs') say({ role: 'assistant', content: 'Here is a README for the project.', changes: proposal([{ name: 'README.md', content: data.answer }], files) });
      else say({ role: 'assistant', content: data.answer, agents: data.agents, changes: data.changes && proposal(data.changes.files, files, data.changes.deletes) });
    } catch (error) {
      say({ role: 'assistant', content: error.message, failed: true });
    }
    setBusy(false);
  };

  const mark = (changes, state) => setMessages((all) => all.map((m) => (m.changes ? { ...m, changes: m.changes.map((c) => (changes.includes(c) ? { ...c, state } : c)) } : m)));
  const write = async (changes, state, label) => {
    setApplying(true);
    try {
      await onApply(changes.map((c) => ({ name: c.name, content: state === 'accepted' ? c.after : c.before })), label);
      mark(changes, state);
    } catch (error) {
      fail(error);
    }
    setApplying(false);
  };

  useEffect(() => {
    if (request && handled.current !== request.id) {
      handled.current = request.id;
      ask(request.action, request.question, request.label, request);
      // Cleared so that reopening the panel never sends (and pays for) it twice.
      onHandled?.();
    }
  }, [request]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = (event) => {
    event.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setText('');
    ask(mode, question);
  };

  const clear = () => api(`/ai/history/${projectId}`, { method: 'DELETE' }).then(() => setMessages([])).catch(fail);

  return (
    <div className="d-flex h-100 min-h-0 flex-column">
      {!server.aiReady && <p className="border-bottom border-line bg-accent-soft px-3 py-2 fs-xs">AI is off. Add <code>AI_API_KEY</code> to <code>server/.env</code> and restart the server.</p>}
      <div className="d-flex flex-wrap gap-1 border-bottom border-line p-2">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => ask('explain')}>Explain</button>
        {QUICK.map(([label, instruction]) => (
          <button key={label} type="button" className="btn btn-sm" disabled={busy || !editor.current()} onClick={() => ask('edit', instruction(editor.current().name), label)}>{label}</button>
        ))}
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setWebsite(true)}>Build website</button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => ask('docs', 'Write the README')}>Write README</button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-3 fs-sm">
        {messages.length === 0 && <p className="muted">Tell me what to build or change. You see every change and accept or reject it before it touches your files.</p>}
        {messages.map((m, i) => (
          m.role === 'user'
            ? <p key={i} className="ms-6 whitespace-pre-wrap rounded-2 bg-accent-soft px-3 py-2">{m.content}</p>
            : m.failed
              ? <p key={i} className="error" role="alert">{m.content}</p>
              : (
                <div key={i} className="space-y-2">
                  <Markdown
                    text={m.content}
                    actions={(code) => (
                      <button type="button" className="btn btn-sm" onClick={() => editor.insert(code)}>Insert at cursor</button>
                    )}
                  />
                  <AgentTrace agents={m.agents} />
                  {m.changes?.length > 0 && (
                    <Proposal
                      changes={m.changes}
                      files={editor.files()}
                      busy={applying}
                      onAccept={(changes) => write(changes, 'accepted', 'Before AI change')}
                      onReject={(changes) => mark(changes, 'rejected')}
                      onUndo={(change) => write([change], 'rejected')}
                    />
                  )}
                </div>
              )
        ))}
        {busy && <p className="muted" role="status">{busy === 'edit' ? 'The agents are planning, coding and reviewing. This can take up to a minute…' : 'Thinking…'}</p>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="space-y-2 border-top border-line p-2">
        <textarea
          className="input"
          rows={2}
          maxLength={4000}
          aria-label="Message to the assistant"
          placeholder={mode === 'edit' ? 'Add a dark mode button' : 'Why is my button not responding?'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }}
        />
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 fs-xs">
          <div className="d-flex gap-1" role="group" aria-label="What Send does">
            {[['edit', 'Edit files'], ['chat', 'Just ask']].map(([id, label]) => (
              <button key={id} type="button" className={`btn btn-sm ${mode === id ? 'btn-on' : ''}`} aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
          <div className="d-flex gap-1">
            <button type="button" className="btn btn-sm" onClick={clear} disabled={!messages.length}>Clear chat</button>
            <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>Send</button>
          </div>
        </div>
      </form>
      {website && (
        <Modal title="Build a website" onClose={() => setWebsite(false)}>
          <Form
            submit="Generate files"
            onSubmit={async ({ question }) => {
              const { files } = await api('/ai', { method: 'POST', body: { action: 'website', question, projectId } });
              say({ role: 'user', content: question });
              say({ role: 'assistant', content: 'Here are the website files.', changes: proposal(files, editor.files()) });
              setWebsite(false);
            }}
          >
            <p className="muted fs-sm">You review the generated files before they are added.</p>
            <textarea name="question" className="input" rows={4} required maxLength={4000} aria-label="Describe the website" placeholder="A university student portal with a login page and a dashboard" />
          </Form>
        </Modal>
      )}
    </div>
  );
}
