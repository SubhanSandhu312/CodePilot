import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Field, Form } from '../components/ui.jsx';
import Markdown from '../components/Markdown.jsx';

const TOOLS = {
  website: { name: 'Website generator', help: 'Describe a site. CodePilot creates a new project with its files.', question: 'Describe the website' },
  generate: { name: 'Generate code', help: 'Ask for a snippet, a form, a component or an animation.', question: 'What should it do?' },
  explain: { name: 'Explain', help: 'Paste code to have it explained.', code: true },
  fix: { name: 'Debug', help: 'Paste code to find and fix bugs.', code: true, question: 'What goes wrong? (optional)', optional: true },
  optimize: { name: 'Optimize', help: 'Paste code to make it cleaner.', code: true },
  comment: { name: 'Comment', help: 'Paste code to have comments added.', code: true },
  learn: { name: 'Learning mode', help: 'Learn a topic step by step, with practice questions.', question: 'What do you want to learn? Or answer the question.', chat: true },
};

export default function AIStudio() {
  const { server, notify } = useApp();
  const navigate = useNavigate();
  const [tool, setTool] = useState('website');
  const [turns, setTurns] = useState([]);
  const current = TOOLS[tool];
  // DISPLAY SETTINGS
const MESSAGE_ORDER = 'user-first';
// Options: 'user-first' | 'assistant-first'

const CONVERSATION_ORDER = 'oldest-first';
// Options: 'oldest-first' | 'newest-first'

  const submit = async ({ question = '', code = '' }, form) => {
    if (tool === 'website') {
      const { files } = await api('/ai', { method: 'POST', body: { action: tool, question } });
      const { project } = await api('/projects', { method: 'POST', body: { name: question.slice(0, 60), type: 'blank', files } });
      notify('Project created');
      return navigate(`/p/${project.id}`);
    }
    const history = current.chat ? turns.slice(-10).map(({ role, content }) => ({ role, content })) : [];
    const { answer } = await api('/ai', { method: 'POST', body: { action: tool, question, code, history } });
    const asked = question || code.slice(0, 200);
    setTurns((t) => [...(current.chat ? t : []), { role: 'user', content: asked }, { role: 'assistant', content: answer }]);
    if (current.chat) form.reset();
    return undefined;
  };

  return (
    <div className="page">
      <h1>AI Studio</h1>
      {!server.aiReady && <p className="card mt-3 bg-accent-soft p-3 fs-sm">AI is off. Add <code>AI_API_KEY</code> to <code>server/.env</code> and restart the server.</p>}
      <div className="mt-5 d-grid gap-6 lg-grid-cols--14rem_1fr">
        <div className="d-flex flex-wrap gap-1 flex-lg-column">
          {Object.entries(TOOLS).map(([id, t]) => (
            <button key={id} type="button" className={`btn justify-content-lg-start ${tool === id ? 'btn-on' : ''}`} aria-pressed={tool === id} onClick={() => { setTool(id); setTurns([]); }}>{t.name}</button>
          ))}
        </div>
        <div>
          <p className="muted mb-3">{current.help}</p>
          <Form key={tool} onSubmit={submit} submit={tool === 'website' ? 'Create project' : 'Ask CodePilot'}>
            {current.question && <Field label={current.question}><textarea name="question" className="input" rows={3} maxLength={4000} required={!current.optional} /></Field>}
            {current.code && <Field label="Code"><textarea name="code" className="input font-mono" rows={12} maxLength={60000} required spellCheck={false} /></Field>}
          </Form>  
          {/* ui.jsx */}
          {/* <div className="mt-6 space-y-4" aria-live="polite">
            {turns.map((turn, i) => (turn.role === 'user'
              ? <p key={i} className="muted text-truncate border-top border-line pt-3 fs-sm">You: {turn.content}</p>
              : <Markdown key={i} text={turn.content} actions={(code) => <button type="button" className="btn btn-sm" onClick={() => navigator.clipboard.writeText(code).then(() => notify('Copied'))}>Copy</button>} />))}
          </div> */}
          <div className="mt-6 space-y-4" aria-live="polite">
            {(() => {
              // Group each user question with its AI response
              const pairs = [];

              for (let i = 0; i < turns.length; i++) {
                if (turns[i].role === 'user') {
                  pairs.push({
                    user: turns[i],
                    assistant: turns[i + 1]?.role === 'assistant' ? turns[i + 1] : null
                  });

                  if (turns[i + 1]?.role === 'assistant') i++;
                } else {
                  pairs.push({ user: null, assistant: turns[i] });
                }
              }

              // Reverse conversation order if requested
              if (CONVERSATION_ORDER === 'newest-first') {
                pairs.reverse();
              }

              return pairs.map((pair, i) => (
                <div key={i} className="space-y-4">

                  {MESSAGE_ORDER === 'user-first' && pair.user && (
                    <p className="muted text-truncate border-top border-line pt-3 fs-sm">
                      You: {pair.user.content}
                    </p>
                  )}

                  {pair.assistant && (
                    <Markdown
                      text={pair.assistant.content}
                      actions={(code) => (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            navigator.clipboard.writeText(code).then(() => notify('Copied'))
                          }
                        >
                          Copy
                        </button>
                      )}
                    />
                  )}

                  {MESSAGE_ORDER === 'assistant-first' && pair.user && (
                    <p className="muted text-truncate border-top border-line pt-3 fs-sm">
                      You: {pair.user.content}
                    </p>
                  )}

                </div>
              ));
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
