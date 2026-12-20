import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Status, useLoad, when } from '../components/ui.jsx';

const LABELS = { 'project.create': 'Created', 'project.delete': 'Deleted', 'lesson.complete': 'Finished lesson', 'challenge.pass': 'Passed' };

export default function Dashboard() {
  const { user } = useApp();
  const load = useLoad(() => api('/dashboard'));
  const data = load.data;
  const max = data ? Math.max(1, ...data.days.map((d) => d.count)) : 1;

  return (
    <div className="page">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <h1>Welcome, {user.name.split(' ')[0]}</h1>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/workspace?new=1" className="btn btn-primary">New project</Link>
          <Link to="/ai" className="btn">Generate a website</Link>
          <Link to="/learn" className="btn">Continue learning</Link>
        </div>
      </div>
      <Status load={load} />
      {data && (
        <>
          <dl className="card mt-6 d-grid grid-cols-2 gap-px overflow-hidden bg-line sm-grid-cols-4">
            {[['Projects', data.stats.projects], ['Files', data.stats.files], ['Lines of code', data.stats.lines], ['Published', data.stats.published], ['Versions saved', data.stats.versions], ['AI requests', data.stats.aiRequests], ['Lessons', `${data.stats.lessons} / ${data.stats.totalLessons}`], ['Challenges passed', data.stats.challenges]].map(([label, value]) => (
              <div key={label} className="bg-surface p-4">
                <dt className="muted fs-xs">{label}</dt>
                <dd className="fs-2xl fw-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 d-grid gap-8 lg-grid-cols-2">
            <section>
              <h2 className="mb-2">Recent projects</h2>
              {data.recent.length === 0 ? <p className="muted">Nothing yet. <Link to="/workspace?new=1" className="text-accent text-decoration-underline">Create your first project.</Link></p> : (
                <ul className="card divide-y ">
                  {data.recent.map((p) => (
                    <li key={p.id}><Link to={`/p/${p.id}`} className="d-flex justify-content-between gap-3 px-4 py-2-5 text-decoration-none hover-bg-sunken"><span className="text-truncate fw-medium">{p.name}</span><span className="muted flex-shrink-0 fs-sm">opened {when(p.lastOpenedAt)}</span></Link></li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h2 className="mb-2">Last 14 days</h2>
              <div className="card d-flex h-36 align-items-end gap-1 p-3" role="img" aria-label={`Activity per day: ${data.days.map((d) => d.count).join(', ')}`}>
                {data.days.map((d) => (
                  <div key={d.date} className="d-flex h-100 flex-1 align-items-end" title={`${d.date}: ${d.count}`}>
                    <div className="w-100 rounded-1 bg-accent" style={{ height: d.count ? `${(d.count / max) * 100}%` : '2px', opacity: d.count ? 1 : 0.25 }} />
                  </div>
                ))}
              </div>
              <ul className="mt-3 space-y-1 fs-sm">
                {data.activity.map((a, i) => <li key={i} className="d-flex justify-content-between gap-3"><span className="text-truncate">{LABELS[a.type] ?? a.type} <span className="fw-medium">{a.detail}</span></span><span className="muted flex-shrink-0">{when(a.createdAt)}</span></li>)}
              </ul>
            </section>
          </div>

          <section className="mt-8">
            <h2 className="mb-2">Achievements</h2>
            <ul className="d-grid gap-2 sm-grid-cols-2 lg-grid-cols-4">
              {data.badges.map((b) => (
                <li key={b.name} className={`card p-3 ${b.earned ? 'border-accent bg-accent-soft' : ''}`}>
                  <p className="fw-semibold">{b.name}</p>
                  <p className="muted fs-sm">{b.goal}</p>
                  <p className="mt-1 fs-xs">{b.earned ? 'Earned' : 'Not yet'}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
