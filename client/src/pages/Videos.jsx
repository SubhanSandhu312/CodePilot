import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, PlayCircle, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { Status, useLoad } from '../components/ui.jsx';

export default function Videos() {
  const load = useLoad(() => api('/learn/topics'));
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('all');
  const [playing, setPlaying] = useState(null);
  const items = useMemo(
    () => (load.data?.topics ?? []).flatMap((t) => t.lessons.filter((l) => l.video).map((l) => ({ ...l, topicId: t.id, topicTitle: t.title }))),
    [load.data],
  );
  const topics = [...new Map(items.map((i) => [i.topicId, i.topicTitle]))];
  const q = query.trim().toLowerCase();
  const shown = items.filter((i) => (topic === 'all' || i.topicId === topic) && (!q || `${i.video.title} ${i.video.channel} ${i.title}`.toLowerCase().includes(q)));

  return (
    <div className="page !max-w-6xl">
      <h1>Video library</h1>
      <p className="muted mt-1 text-sm">{items.length} hand-picked tutorials, each linked to a lesson with a practice example and a quiz.</p>
      <Status load={load} />
      {load.data && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search size={14} className="muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="search" className="input !pl-8" placeholder="Search videos" aria-label="Search videos" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by topic">
              {[['all', 'All'], ...topics].map(([id, title]) => (
                <button key={id} type="button" aria-pressed={topic === id} className={`btn btn-sm ${topic === id ? 'btn-primary' : ''}`} onClick={() => setTopic(id)}>{title}</button>
              ))}
            </div>
          </div>
          <p className="muted mt-3 text-sm" role="status">{shown.length} video{shown.length === 1 ? '' : 's'}</p>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((i) => (
              <li key={i.id} className="card glass overflow-hidden">
                <div className="aspect-video">
                  {playing === i.id ? (
                    <iframe className="size-full" src={`https://www.youtube-nocookie.com/embed/${i.video.id}?autoplay=1&rel=0`} title={i.video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                  ) : (
                    <button type="button" onClick={() => setPlaying(i.id)} className="group relative size-full" aria-label={`Play video: ${i.video.title}`}>
                      <img src={`https://i.ytimg.com/vi/${i.video.id}/hqdefault.jpg`} alt="" className="size-full object-cover" loading="lazy" />
                      <span className="absolute inset-0 grid place-items-center bg-black/30 transition group-hover:bg-black/15"><PlayCircle size={52} className="text-white drop-shadow" /></span>
                    </button>
                  )}
                </div>
                <div className="space-y-1 p-3">
                  <h3 className="!text-sm leading-snug">{i.video.title}</h3>
                  <p className="muted text-xs">{i.video.channel} · {i.topicTitle}</p>
                  <p className="flex justify-between pt-1 text-sm">
                    <Link to="/learn" state={{ lesson: i.id }} className="text-accent">Lesson: {i.title}</Link>
                    <a href={`https://www.youtube.com/watch?v=${i.video.id}`} target="_blank" rel="noreferrer" aria-label="Open on YouTube"><ExternalLink size={14} /></a>
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="muted mt-6">No videos match. Try another search or topic.</p>}
        </>
      )}
    </div>
  );
}
