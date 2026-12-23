import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Ask, Field, Form, Modal, Status, useLoad, when } from '../components/ui.jsx';

const NEW_CHALLENGE = {
  slug: 'my-challenge', title: 'My challenge', difficulty: 'easy', kind: 'js', instructions: 'Return twice the number.',
  starter: 'function double(n) {\n}\n', functionName: 'double', tests: [{ name: 'double(2)', args: [2], expected: 4 }],
};

const Table = ({ head, children }) => (
  <div className="card mt-2 overflow-x-auto">
    <table className="w-100 text-start fs-sm">
      <thead><tr className="border-bottom border-line">{head.map((h) => <th key={h} className="px-3 py-2 fw-medium">{h}</th>)}</tr></thead>
      <tbody className="divide-y ">{children}</tbody>
    </table>
  </div>
);
const Cell = ({ children }) => <td className="px-3 py-2 align-middle">{children}</td>;

function Overview() {
  const load = useLoad(() => api('/admin/overview'));
  const d = load.data;
  if (!d) return <Status load={load} />;
  return (
    <>
      <dl className="d-grid grid-cols-2 gap-3 sm-grid-cols-5">
        {[['Users', d.totals.users], ['Projects', d.totals.projects], ['Public', d.totals.public], ['Submissions', d.totals.submissions], ['AI requests', d.totals.aiRequests]].map(([k, v]) => (
          <div key={k} className="card p-3"><dt className="muted fs-xs">{k}</dt><dd className="fs-2xl fw-semibold">{v}</dd></div>
        ))}
      </dl>
      <h2 className="mt-6">AI usage</h2>
      {d.ai.length === 0 ? <p className="muted">No AI requests yet.</p> : <Table head={['Action', 'Requests']}>{d.ai.map((a) => <tr key={a.action}><Cell>{a.action}</Cell><Cell>{a.count}</Cell></tr>)}</Table>}
      <h2 className="mt-6">Latest activity</h2>
      <Table head={['User', 'Event', 'Detail', 'When']}>{d.activity.map((a, i) => <tr key={i}><Cell>{a.user}</Cell><Cell>{a.type}</Cell><Cell>{a.detail}</Cell><Cell>{when(a.createdAt)}</Cell></tr>)}</Table>
    </>
  );
}

function Users({ confirm }) {
  const { fail } = useApp();
  const load = useLoad(() => api('/admin/users'));
  const patch = (id, body) => api(`/admin/users/${id}`, { method: 'PATCH', body }).then(load.reload).catch(fail);
  if (!load.data) return <Status load={load} />;
  return (
    <Table head={['Name', 'E-mail', 'Role', 'Joined', 'Actions']}>
      {load.data.users.map((u) => (
        <tr key={u.id}>
          <Cell>{u.name} {u.blocked && <span className="tag text-bad">Blocked</span>}</Cell>
          <Cell>{u.email}</Cell><Cell>{u.role}</Cell><Cell>{new Date(u.createdAt).toLocaleDateString()}</Cell>
          <Cell>
            <span className="d-flex gap-1">
              <button type="button" className="btn btn-sm" onClick={() => patch(u.id, { blocked: !u.blocked })}>{u.blocked ? 'Unblock' : 'Block'}</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => confirm(`Delete ${u.name} and all of their projects?`, () => api(`/admin/users/${u.id}`, { method: 'DELETE' }).then(load.reload))}>Delete</button>
            </span>
          </Cell>
        </tr>
      ))}
    </Table>
  );
}

function Content({ confirm }) {
  const { fail } = useApp();
  const reports = useLoad(() => api('/admin/reports'));
  const projects = useLoad(() => api('/admin/projects'));
  const reload = () => Promise.all([reports.reload(), projects.reload()]);
  const remove = (id, name) => confirm(`Delete the public project "${name}"?`, () => api(`/admin/projects/${id}`, { method: 'DELETE' }).then(reload));
  return (
    <>
      {/* <h2>Reports</h2>
      <Status load={reports} /> */}
      {/* {reports.data?.reports.length === 0 && <p className="muted">No open reports.</p>} */}
      <ul className="mt-2 space-y-2">
        {reports.data?.reports.map((r) => (
          <li key={r.id} className="card d-flex flex-wrap align-items-center justify-content-between gap-2 p-3 fs-sm">
            <span><Link to={`/gallery/${r.projectId}`} className="fw-medium text-decoration-underline">{r.project}</Link>: {r.reason} <span className="muted">({r.reporter})</span></span>
            <span className="d-flex gap-1">
              <button type="button" className="btn btn-sm" onClick={() => api(`/admin/reports/${r.id}`, { method: 'PATCH' }).then(reports.reload).catch(fail)}>Dismiss</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(r.projectId, r.project)}>Delete project</button>
            </span>
          </li>
        ))}
      </ul>
      <h2 className="mt-6">Public projects</h2>
      <Status load={projects} />
      {projects.data && (
        <Table head={['Name', 'Author', 'Edited', '']}>
          {projects.data.projects.map((p) => (
            <tr key={p.id}><Cell><Link to={`/gallery/${p.id}`} className="text-decoration-underline">{p.name}</Link></Cell><Cell>{p.author}</Cell><Cell>{when(p.updatedAt)}</Cell><Cell><button type="button" className="btn btn-sm btn-danger" onClick={() => remove(p.id, p.name)}>Delete</button></Cell></tr>
          ))}
        </Table>
      )}
    </>
  );
}

function ChallengeAdmin({ confirm }) {
  const load = useLoad(() => api('/admin/challenges'));
  const [editing, setEditing] = useState(null);
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing(NEW_CHALLENGE)}>New challenge</button>
      <Status load={load} />
      {load.data && (
        <Table head={['Title', 'Level', 'Type', '']}>
          {load.data.challenges.map((c) => (
            <tr key={c.slug}>
              <Cell>{c.title}</Cell><Cell>{c.difficulty}</Cell><Cell>{c.kind}</Cell>
              <Cell>
                <span className="d-flex gap-1">
                  <button type="button" className="btn btn-sm" onClick={() => setEditing(c)}>Edit</button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => confirm(`Delete "${c.title}"? Built-in challenges come back when the server restarts.`, () => api(`/admin/challenges/${c.slug}`, { method: 'DELETE' }).then(load.reload))}>Delete</button>
                </span>
              </Cell>
            </tr>
          ))}
        </Table>
      )}
      {editing && (
        <Modal wide title="Challenge" onClose={() => setEditing(null)}>
          <Form
            submit="Save challenge"
            onSubmit={async ({ json }) => {
              let body;
              try {
                body = JSON.parse(json);
              } catch {
                throw new Error('That is not valid JSON');
              }
              await api(`/admin/challenges/${encodeURIComponent(body.slug)}`, { method: 'PUT', body });
              setEditing(null);
              await load.reload();
            }}
          >
            <Field label="Definition (JSON)" hint="JavaScript challenges test functionName with args and expected. Page challenges use a check expression.">
              <textarea name="json" className="input font-mono" rows={18} spellCheck={false} defaultValue={JSON.stringify(editing, null, 2)} />
            </Field>
          </Form>
        </Modal>
      )}
    </>
  );
}

const AGENTS = {
  planner: ['Agent 1 · Planner', 'Breaks the request into steps'],
  coder: ['Agent 2 · Coder', 'Writes the file changes'],
  reviewer: ['Agent 3 · Reviewer', 'Checks the code, sends it back if it fails'],
  tutor: ['Agent 4 · Tutor', 'Explains the result to the student'],
  fallback: ['Backup · OpenRouter', 'Used only when every Gemini key has failed'],
};

function AiAgents() {
  const { fail } = useApp();
  const load = useLoad(() => api('/admin/ai-keys'));
  const [tests, setTests] = useState(null);
  const [busy, setBusy] = useState(false);
  const test = async () => {
    setBusy(true);
    try {
      const data = await api('/admin/ai-keys/test', { method: 'POST' });
      setTests(Object.fromEntries(data.results.map((r) => [r.label, r])));
      load.setData({ agents: data.agents, fallback: data.fallback });
    } catch (error) {
      fail(error);
    }
    setBusy(false);
  };
  const d = load.data;
  if (!d) return <Status load={load} />;
  return (
    <>
      <p className="muted max-w-2xl fs-sm">Each agent uses its own Gemini key and borrows the others if it fails. OpenRouter answers only when all Gemini keys are down. Keys are set in <code>server/.env</code> and shown here masked.</p>
      <button type="button" className="btn btn-primary btn-sm mt-3" disabled={busy} onClick={test}>{busy ? 'Testing…' : 'Test all keys'}</button>
      <ul className="mt-3 d-grid gap-3 md-grid-cols-2">
        {/* {[...d.agents, d.fallback].map((a) => { */}
            {[...d.agents]
      .sort((a, b) => {
        const order = ['planner', 'coder', 'reviewer', 'tutor'];
        return order.indexOf(a.role) - order.indexOf(b.role);
      })
      .concat(d.fallback)
      .map((a) => {
          const [name, job] = AGENTS[a.role];
          const result = tests?.[a.label];
          return (
            <li key={a.label} className="card p-3 fs-sm">
              <div className="d-flex align-items-center justify-content-between gap-2">
                <h3>{name}</h3>
                {!a.configured ? <span className="tag text-bad">No key</span> : result ? <span className={`tag ${result.ok ? 'text-ok' : 'text-bad'}`}>{result.ok ? `Works · ${result.ms} ms` : 'Failed'}</span> : a.cooling ? <span className="tag text-warn">Resting</span> : <span className="tag">Ready</span>}
              </div>
              <p className="muted fs-xs">{job}</p>
              <p className="mt-2 font-mono fs-xs">{a.configured ? a.key : 'Not set'} · {a.model}</p>
              <p className="muted mt-1 fs-xs">{a.ok} answered · {a.failed} failed{a.lastAt ? ` · last used ${when(a.lastAt)}` : ''}</p>
              {(result?.error || a.lastError) && <p className="mt-1 break-words fs-xs text-bad">{result?.error || a.lastError}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

const TABS = { overview: ['Overview', Overview], agents: ['AI agents', AiAgents], users: ['Users', Users], content: ['Content', Content], challenges: ['Challenges', ChallengeAdmin] };

function Portal({ onLock }) {
  const [tab, setTab] = useState('overview');
  const [ask, setAsk] = useState(null);
  const View = TABS[tab][1];
  const confirm = (message, run) => setAsk({ title: 'Please confirm', message, action: 'Delete', danger: true, run });
  return (
    <div className="page">
      <div className="d-flex align-items-center justify-content-between gap-2">
        <h1>Administration</h1>
        <button type="button" className="btn btn-sm" onClick={onLock}>Lock portal</button>
      </div>
      <div className="my-4 d-flex flex-wrap gap-1">
        {Object.entries(TABS).map(([id, [label]]) => <button key={id} type="button" className={`btn btn-sm ${tab === id ? 'btn-on' : ''}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <View confirm={confirm} />
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}

/** The portal is locked behind its own password. It does not use the CodePilot login. */
export default function Admin() {
  const [open, setOpen] = useState(null);
  useEffect(() => {
    api('/admin/session').then((d) => setOpen(d.admin)).catch(() => setOpen(false));
  }, []);
  if (open === null) return <p className="muted py-16 text-center">Loading…</p>;
  if (open) return <Portal onLock={() => api('/admin/logout', { method: 'POST' }).finally(() => setOpen(false))} />;
  return (
    <div className="page max-w-sm">
      <h1>Admin portal</h1>
      <p className="muted mb-4 mt-1 fs-sm">Enter the admin password to continue.</p>
      <Form submit="Unlock" onSubmit={async ({ password }) => { await api('/admin/login', { method: 'POST', body: { password } }); setOpen(true); }}>
        <Field label="Password"><input name="password" type="password" className="input" autoComplete="off" autoFocus required /></Field>
      </Form>
    </div>
  );
}
