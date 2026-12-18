import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Status, useLoad, when } from '../components/ui.jsx';
import { buildPreview } from '../lib/preview.js';

export default function Gallery() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const load = useLoad(() => api(`/gallery?q=${encodeURIComponent(query)}`), [query]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="page">
      <h1>Community</h1>
      <p className="muted mt-1">Projects that people chose to publish.</p>
      <input type="search" className="input mt-4 !w-72" placeholder="Search public projects" aria-label="Search public projects" value={text} onChange={(e) => setText(e.target.value)} />
      <Status load={load} />
      {load.data?.projects.length === 0 && <p className="muted py-10">{query ? 'No projects match.' : 'No published projects yet. Open one of yours and use Share to publish it.'}</p>}
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {load.data?.projects.map((p) => (
          <li key={p.id} className="card overflow-hidden">
            <div className="h-40 overflow-hidden border-b border-line bg-white" aria-hidden="true">
              {/* Scripts are off in thumbnails. */}
              <iframe title="" tabIndex={-1} sandbox="" loading="lazy" srcDoc={buildPreview(p.files)} className="pointer-events-none h-80 w-[200%] origin-top-left scale-50 border-0" />
            </div>
            <div className="p-3">
              <Link to={`/gallery/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>
              <p className="muted line-clamp-2 text-sm">{p.description}</p>
              <p className="muted mt-1 text-xs">{p.author} · {when(p.updatedAt)}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
