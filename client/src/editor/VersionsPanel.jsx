import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Ask, Modal, Status, useLoad, when } from '../components/ui.jsx';
import { Diff } from '../components/Code.jsx';

export default function VersionsPanel({ projectId, files, flush, onRestored }) {
  const { fail, notify } = useApp();
  const base = `/projects/${projectId}/versions`;
  const list = useLoad(() => api(base), [projectId]);
  const [ask, setAsk] = useState(null);
  const [compare, setCompare] = useState(null);

  const save = () => setAsk({
    title: 'Save version',
    label: 'What changed?',
    max: 120,
    run: async (label) => {
      await flush();
      await api(base, { method: 'POST', body: { label } });
      await list.reload();
      notify('Version saved');
    },
  });

  const open = async (version) => {
    try {
      await flush();
      const data = await api(`${base}/${version.id}`);
      const names = [...new Set([...data.files, ...files].map((f) => f.name))];
      const changed = names.filter((n) => data.files.find((f) => f.name === n)?.content !== files.find((f) => f.name === n)?.content);
      setCompare({ ...version, files: data.files, changed, name: changed[0] });
    } catch (error) {
      fail(error);
    }
  };

  const restore = (version) => setAsk({
    title: 'Restore version',
    message: `Replace the current files with "${version.label}"? The current files are saved as a version first.`,
    action: 'Restore',
    run: async () => {
      await flush();
      const { project } = await api(`${base}/${version.id}/restore`, { method: 'POST' });
      onRestored(project.files);
      setCompare(null);
      await list.reload();
    },
  });

  return (
    <div className="h-full overflow-auto p-3 text-sm">
      <button type="button" className="btn btn-primary btn-sm mb-3" onClick={save}>Save version</button>
      <Status load={list} />
      {list.data?.versions.length === 0 && <p className="muted">No versions yet. Save one before a big change.</p>}
      <ul className="space-y-2">
        {list.data?.versions.map((v) => (
          <li key={v.id} className="card p-2">
            <p className="font-medium">{v.label}</p>
            <p className="muted text-xs">{v.author} · {new Date(v.createdAt).toLocaleString()} ({when(v.createdAt)})</p>
            <div className="mt-1.5 flex gap-1">
              <button type="button" className="btn btn-sm" onClick={() => open(v)}>Compare</button>
              <button type="button" className="btn btn-sm" onClick={() => restore(v)}>Restore</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setAsk({ title: 'Delete version', message: `Delete "${v.label}"?`, action: 'Delete', danger: true, run: async () => { await api(`${base}/${v.id}`, { method: 'DELETE' }); await list.reload(); } })}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {compare && (
        <Modal wide title={`Compare with "${compare.label}"`} onClose={() => setCompare(null)}>
          {compare.changed.length === 0 ? <p>This version is the same as the current files.</p> : (
            <>
              <p className="muted mb-2 text-xs">Left: the saved version. Right: now.</p>
              <div className="mb-2 flex flex-wrap gap-1">
                {compare.changed.map((n) => (
                  <button key={n} type="button" className={`btn btn-sm font-mono ${n === compare.name ? 'btn-on' : ''}`} onClick={() => setCompare({ ...compare, name: n })}>{n}</button>
                ))}
              </div>
              <Diff file={compare.name} before={compare.files.find((f) => f.name === compare.name)?.content ?? ''} after={files.find((f) => f.name === compare.name)?.content ?? ''} />
            </>
          )}
        </Modal>
      )}
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
