import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Modal } from '../components/ui.jsx';

export default function ShareDialog({ project, onChange, onClose }) {
  const { fail, notify } = useApp();
  const [busy, setBusy] = useState(false);

  const act = async (run) => {
    setBusy(true);
    try {
      await run();
    } catch (error) {
      fail(error);
    }
    setBusy(false);
  };

  const toggle = (kind, enabled) => act(async () => {
    const tokens = await api(`/projects/${project.id}/share`, { method: 'POST', body: { kind, enabled } });
    onChange(tokens);
  });

  const setPublic = (on) => act(async () => {
    const visibility = on ? 'public' : 'private';
    await api(`/projects/${project.id}`, { method: 'PUT', body: { visibility } });
    onChange({ visibility });
  });

  const copy = (url) => navigator.clipboard.writeText(url).then(() => notify('Link copied'), () => notify('Copy failed. Select the link and copy it.', true));

  const link = (kind, title, help) => {
    const token = project[`${kind}Token`];
    const url = token ? `${location.origin}/s/${token}` : '';
    return (
      <section className="border-top border-line pt-3">
        <div className="d-flex align-items-start justify-content-between gap-3">
          <div>
            <h3>{title}</h3>
            <p className="muted fs-sm">{help}</p>
          </div>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => toggle(kind, !token)}>{token ? 'Turn off' : 'Create link'}</button>
        </div>
        {token && (
          <div className="mt-2 d-flex gap-1">
            <input className="input font-mono" readOnly value={url} aria-label={`${title} address`} onFocus={(e) => e.target.select()} />
            <button type="button" className="btn" onClick={() => copy(url)}>Copy</button>
          </div>
        )}
      </section>
    );
  };

  return (
    <Modal title="Share project" onClose={onClose}>
      <div className="space-y-4">
        <label className="d-flex align-items-start gap-2">
          <input type="checkbox" className="mt-1" checked={project.visibility === 'public'} disabled={busy} onChange={(e) => setPublic(e.target.checked)} />
          <span><span className="fw-medium">Show in the community gallery</span><span className="muted d-block fs-sm">Anyone can see and copy it.</span></span>
        </label>
        {link('view', 'View link', 'People with this link can look and make their own copy.')}
        {link('edit', 'Edit link', 'People who log in with this link edit with you in real time. Turning it off removes them.')}
      </div>
    </Modal>
  );
}
