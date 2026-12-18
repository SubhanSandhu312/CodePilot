import { useState } from 'react';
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
    <table className="w-full text-left text-sm">
      <thead><tr className="border-b border-line">{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{children}</tbody>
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
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[['Users', d.totals.users], ['Projects', d.totals.projects], ['Public', d.totals.public], ['Submissions', d.totals.submissions], ['AI requests', d.totals.aiRequests]].map(([k, v]) => (
          <div key={k} className="card p-3"><dt className="muted text-xs">{k}</dt><dd className="text-2xl font-semibold">{v}</dd></div>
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
  const { user: me, fail } = useApp();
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
            {u.id === me.id ? <span className="muted">You</span> : (
              <span className="flex gap-1">
                <button type="button" className="btn btn-sm" onClick={() => patch(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })}>{u.role === 'admin' ? 'Make user' : 'Make admin'}</button>
                <button type="button" className="btn btn-sm" onClick={() => patch(u.id, { blocked: !u.blocked })}>{u.blocked ? 'Unblock' : 'Block'}</button>
                <button type="button" className="btn btn-sm btn-danger" onClick={() => confirm(`Delete ${u.name} and all of their projects?`, () => api(`/admin/users/${u.id}`, { method: 'DELETE' }).then(load.reload))}>Delete</button>
              </span>
            )}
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
      <h2>Reports</h2>
      <Status load={reports} />
      {reports.data?.reports.length === 0 && <p className="muted">No open reports.</p>}
      <ul className="mt-2 space-y-2">
        {reports.data?.reports.map((r) => (
          <li key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span><Link to={`/gallery/${r.projectId}`} className="font-medium underline">{r.project}</Link>: {r.reason} <span className="muted">({r.reporter})</span></span>
            <span className="flex gap-1">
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
            <tr key={p.id}><Cell><Link to={`/gallery/${p.id}`} className="underline">{p.name}</Link></Cell><Cell>{p.author}</Cell><Cell>{when(p.updatedAt)}</Cell><Cell><button type="button" className="btn btn-sm btn-danger" onClick={() => remove(p.id, p.name)}>Delete</button></Cell></tr>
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
                <span className="flex gap-1">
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

const TABS = { overview: ['Overview', Overview], users: ['Users', Users], content: ['Content', Content], challenges: ['Challenges', ChallengeAdmin] };

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [ask, setAsk] = useState(null);
  const View = TABS[tab][1];
  const confirm = (message, run) => setAsk({ title: 'Please confirm', message, action: 'Delete', danger: true, run });
  return (
    <div className="page">
      <h1>Administration</h1>
      <div className="my-4 flex flex-wrap gap-1">
        {Object.entries(TABS).map(([id, [label]]) => <button key={id} type="button" className={`btn btn-sm ${tab === id ? 'btn-on' : ''}`} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <View confirm={confirm} />
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
