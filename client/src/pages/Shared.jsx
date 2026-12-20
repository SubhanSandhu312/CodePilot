import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Ask, Status, useLoad } from '../components/ui.jsx';
import Code from '../components/Code.jsx';
import Preview from '../components/Preview.jsx';

/** Read-only view of a public project (/gallery/:id) or a shared link (/s/:token). */
export default function Shared() {
  const { id, token } = useParams();
  const { user, fail, notify } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const load = useLoad(() => api(token ? `/share/${token}` : `/gallery/${id}`), [id, token]);
  const [active, setActive] = useState(null);
  const [ask, setAsk] = useState(null);
  const [run, setRun] = useState(false);

  if (!load.data) return <div className="page"><Status load={load} /></div>;
  const { project, canJoin } = load.data;
  const file = project.files.find((f) => f.name === active) ?? project.files[0];

  const signedIn = (then) => () => {
    if (!user) return navigate('/login', { state: { from: location.pathname } });
    return then().catch(fail);
  };
  const copy = signedIn(async () => {
    const data = await api('/fork', { method: 'POST', body: token ? { token } : { id } });
    navigate(`/p/${data.id}`);
  });
  const join = signedIn(async () => {
    const data = await api(`/share/${token}/join`, { method: 'POST' });
    navigate(`/p/${data.id}`);
  });
  const report = signedIn(async () => setAsk({
    title: 'Report project', label: 'What is wrong with it?', max: 500, action: 'Send report',
    run: async (reason) => {
      await api(`/gallery/${id}/report`, { method: 'POST', body: { reason } });
      notify('Report sent to the administrators');
    },
  }));

  return (
    <div className="page max-w-6xl">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
        <div>
          <h1>{project.name}</h1>
          <p className="muted fs-sm">By {project.author}. {project.description}</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {canJoin && <button type="button" className="btn btn-primary" onClick={join}>Edit together</button>}
          <button type="button" className={`btn ${canJoin ? '' : 'btn-primary'}`} onClick={copy}>Make my own copy</button>
          {id && <button type="button" className="btn btn-danger" onClick={report}>Report</button>}
          {id && <Link to="/gallery" className="btn">Back</Link>}
        </div>
      </div>
      <div className="card mt-4 d-grid overflow-hidden lg-grid-cols-2">
        <div className="d-flex h--32rem min-w-0 flex-column border-line max-lg-border-b lg-border-r">
          <div className="d-flex overflow-x-auto border-bottom border-line" role="tablist" aria-label="Files">
            {project.files.map((f) => <button key={f.name} type="button" role="tab" aria-selected={f.name === file?.name} className={`px-3 py-1-5 font-mono fs-xs ${f.name === file?.name ? 'bg-accent-soft' : ''}`} onClick={() => setActive(f.name)}>{f.name}</button>)}
          </div>
          <div className="min-h-0 flex-1">{file && <Code file={file.name} path={`shared/${project.id}/${file.name}`} value={file.content} options={{ readOnly: true, minimap: { enabled: false } }} />}</div>
        </div>
        <div className="h--32rem">
          {/* Someone else's scripts run only when the visitor asks. */}
          {run ? <Preview files={project.files} /> : (
            <div className="d-grid h-100 place-items-center p-6 text-center">
              <div>
                <p className="muted mb-3 fs-sm">This runs code written by another user inside a sandbox.</p>
                <button type="button" className="btn btn-primary" onClick={() => setRun(true)}>Run preview</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
