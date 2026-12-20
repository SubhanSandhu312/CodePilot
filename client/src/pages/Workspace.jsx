import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, FolderInput, FolderPlus, LogOut, Pencil, Star, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Ask, Field, Form, Modal, Status, useLoad, when } from '../components/ui.jsx';

const SORTS = {
  edited: ['Last edited', (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)],
  opened: ['Recently opened', (a, b) => new Date(b.lastOpenedAt) - new Date(a.lastOpenedAt)],
  created: ['Newest', (a, b) => new Date(b.createdAt) - new Date(a.createdAt)],
  name: ['Name', (a, b) => a.name.localeCompare(b.name)],
};

function NewProject({ folders, onClose }) {
  const navigate = useNavigate();
  const templates = useLoad(() => api('/projects/templates'));
  return (
    <Modal title="New project" onClose={onClose}>
      <Form
        submit="Create project"
        onSubmit={async (body) => {
          const { project } = await api('/projects', { method: 'POST', body });
          navigate(`/p/${project.id}`);
        }}
      >
        <Field label="Name"><input name="name" className="input" required maxLength={80} autoFocus /></Field>
        <Field label="Description"><textarea name="description" className="input" rows={2} maxLength={300} /></Field>
        <fieldset>
          <legend className="mb-1 fs-sm fw-medium">Start from</legend>
          <Status load={templates} />
          <div className="d-grid gap-1-5">
            {templates.data?.templates.map((t) => (
              <label key={t.id} className="card d-flex cursor-pointer align-items-start gap-2 px-3 py-2 has-checked-border-accent has-checked-bg-accent-soft">
                <input type="radio" name="type" value={t.id} defaultChecked={t.id === 'html'} className="mt-1" />
                <span><span className="fs-sm fw-medium">{t.name}</span><span className="muted d-block fs-xs">{t.description}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {folders.length > 0 && (
          <Field label="Folder">
            <select name="folder" className="input"><option value="">No folder</option>{folders.map((f) => <option key={f}>{f}</option>)}</select>
          </Field>
        )}
      </Form>
    </Modal>
  );
}

export default function Workspace() {
  const { user, setUser, fail, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const load = useLoad(() => api('/projects'));
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('edited');
  const [filter, setFilter] = useState('all');
  const [ask, setAsk] = useState(null);
  const [moving, setMoving] = useState(null);

  const all = load.data?.projects ?? [];
  const shown = all
    .filter((p) => (filter === 'all' ? true : filter === 'favorites' ? p.favorite : filter === 'shared' ? !p.isOwner : p.folder === filter.slice(7)))
    .filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(query.toLowerCase()))
    .sort(SORTS[sort][1]);

  const act = (run) => run().then(load.reload).catch(fail);
  const saveFolders = async (folders) => {
    const data = await api('/auth/me', { method: 'PATCH', body: { folders } });
    setUser(data.user);
  };

  const addFolder = () => setAsk({
    title: 'New folder', label: 'Folder name', max: 40, action: 'Create',
    run: async (name) => {
      await saveFolders([...user.folders, name]);
      setFilter(`folder:${name}`);
    },
  });
  const removeFolder = (folder) => setAsk({
    title: 'Delete folder', message: `Delete the folder "${folder}"? The projects inside are kept.`, action: 'Delete', danger: true,
    run: async () => {
      await Promise.all(all.filter((p) => p.folder === folder).map((p) => api(`/projects/${p.id}`, { method: 'PUT', body: { folder: '' } })));
      await saveFolders(user.folders.filter((f) => f !== folder));
      setFilter('all');
      await load.reload();
    },
  });

  const rename = (p) => setAsk({
    title: 'Rename project', label: 'Name', value: p.name,
    run: async (name) => {
      await api(`/projects/${p.id}`, { method: 'PUT', body: { name } });
      await load.reload();
    },
  });
  const remove = (p) => setAsk({
    title: 'Delete project', message: `Delete "${p.name}" with its files and versions? This cannot be undone.`, action: 'Delete', danger: true,
    run: async () => {
      await api(`/projects/${p.id}`, { method: 'DELETE' });
      await load.reload();
    },
  });
  const leave = (p) => setAsk({
    title: 'Leave project', message: `Stop collaborating on "${p.name}"?`, action: 'Leave', danger: true,
    run: async () => {
      await api(`/projects/${p.id}/leave`, { method: 'POST' });
      await load.reload();
    },
  });

  const tabs = [['all', 'All'], ['favorites', 'Favorites'], ['shared', 'Shared with me'], ...user.folders.map((f) => [`folder:${f}`, f])];

  return (
    <div className="page">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <h1>Projects</h1>
        <div className="d-flex gap-2">
          <button type="button" className="btn" onClick={addFolder}><FolderPlus size={16} /> New folder</button>
          <button type="button" className="btn btn-primary" onClick={() => setParams({ new: '1' })}>New project</button>
        </div>
      </div>

      <div className="mt-5 d-flex flex-wrap align-items-center gap-2">
        <input type="search" className="input w-64" placeholder="Search projects" aria-label="Search projects" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input w-auto" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.entries(SORTS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div className="mt-3 d-flex flex-wrap align-items-center gap-1">
        {tabs.map(([id, label]) => <button key={id} type="button" className={`btn btn-sm ${filter === id ? 'btn-on' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        {filter.startsWith('folder:') && <button type="button" className="btn btn-sm btn-danger" onClick={() => removeFolder(filter.slice(7))}>Delete folder</button>}
      </div>

      <Status load={load} />
      {load.data && shown.length === 0 && <p className="muted py-10 text-center">{all.length ? 'No projects match.' : 'You have no projects yet.'}</p>}
      <ul className="mt-4 d-grid gap-3 sm-grid-cols-2 lg-grid-cols-3">
        {shown.map((p) => (
          <li key={p.id} className="card d-flex flex-column p-4">
            <div className="d-flex align-items-start justify-content-between gap-2">
              <Link to={`/p/${p.id}`} className="min-w-0 text-truncate fw-semibold hover:underline">{p.name}</Link>
              {p.isOwner && (
                <button type="button" className="btn btn-icon mt-n1" aria-pressed={p.favorite} aria-label={p.favorite ? 'Remove from favorites' : 'Add to favorites'} onClick={() => act(() => api(`/projects/${p.id}`, { method: 'PUT', body: { favorite: !p.favorite } }))}>
                  <Star size={16} className={p.favorite ? 'fill-accent text-accent' : ''} />
                </button>
              )}
            </div>
            <p className="muted mt-1 line-clamp-2 min-h-10 fs-sm">{p.description || 'No description'}</p>
            <p className="muted mt-2 d-flex flex-wrap align-items-center gap-2 fs-xs">
              <span>{p.fileCount} {p.fileCount === 1 ? 'file' : 'files'}</span>
              <span>edited {when(p.updatedAt)}</span>
              <span>created {new Date(p.createdAt).toLocaleDateString()}</span>
              {p.folder && <span className="tag">{p.folder}</span>}
              {p.visibility === 'public' && <span className="tag">Public</span>}
              {p.shared && <span className="tag">Shared</span>}
            </p>
            <div className="mt-3 d-flex align-items-center gap-0-5 border-top border-line pt-2">
              <Link to={`/p/${p.id}`} className="btn btn-sm me-auto">Open</Link>
              <button type="button" className="btn btn-icon" aria-label={`Duplicate ${p.name}`} title="Duplicate" onClick={() => act(() => api(`/projects/${p.id}/duplicate`, { method: 'POST' }).then(() => notify('Copy created')))}><Copy size={15} /></button>
              {p.isOwner ? (
                <>
                  <button type="button" className="btn btn-icon" aria-label={`Rename ${p.name}`} title="Rename" onClick={() => rename(p)}><Pencil size={15} /></button>
                  <button type="button" className="btn btn-icon" aria-label={`Move ${p.name} to a folder`} title="Move to folder" onClick={() => setMoving(p)}><FolderInput size={15} /></button>
                  <button type="button" className="btn btn-icon btn-danger" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => remove(p)}><Trash2 size={15} /></button>
                </>
              ) : (
                <button type="button" className="btn btn-icon" aria-label={`Leave ${p.name}`} title="Leave" onClick={() => leave(p)}><LogOut size={15} /></button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {params.has('new') && <NewProject folders={user.folders} onClose={() => setParams({})} />}
      {moving && (
        <Modal title={`Move "${moving.name}"`} onClose={() => setMoving(null)}>
          {user.folders.length === 0 ? <p className="muted">Create a folder first.</p> : (
            <Form submit="Move" onSubmit={async (body) => { await api(`/projects/${moving.id}`, { method: 'PUT', body }); setMoving(null); await load.reload(); }}>
              <Field label="Folder">
                <select name="folder" className="input" defaultValue={moving.folder}><option value="">No folder</option>{user.folders.map((f) => <option key={f}>{f}</option>)}</select>
              </Field>
            </Form>
          )}
        </Modal>
      )}
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
