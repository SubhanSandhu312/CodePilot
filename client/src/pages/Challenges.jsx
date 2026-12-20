import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Status, useLoad } from '../components/ui.jsx';

export default function Challenges() {
  const load = useLoad(() => api('/learn/challenges'));
  const [level, setLevel] = useState('all');
  const list = load.data?.challenges ?? [];

  return (
    <div className="page max-w-3xl">
      <h1>Challenges</h1>
      <p className="muted mt-1">{list.filter((c) => c.done).length} of {list.length} passed</p>
      <div className="mt-4 d-flex gap-1">
        {['all', 'easy', 'medium', 'hard'].map((l) => <button key={l} type="button" className={`btn btn-sm text-capitalize ${level === l ? 'btn-on' : ''}`} aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}
      </div>
      <Status load={load} />
      <ul className="card mt-3 divide-y ">
        {list.filter((c) => level === 'all' || c.difficulty === level).map((c) => (
          <li key={c.slug}>
            <Link to={`/challenges/${c.slug}`} className="d-flex align-items-center justify-content-between gap-3 px-4 py-3 text-decoration-none hover-bg-sunken">
              <span className="fw-medium">{c.title}</span>
              <span className="d-flex align-items-center gap-2">
                {c.done && <span className="fs-sm text-ok">Passed</span>}
                <span className="tag">{c.kind === 'js' ? 'JavaScript' : 'Web page'}</span>
                <span className="tag text-capitalize">{c.difficulty}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
