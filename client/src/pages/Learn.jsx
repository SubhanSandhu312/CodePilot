import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ExternalLink, PlayCircle, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Status, useLoad } from '../components/ui.jsx';
import Code from '../components/Code.jsx';
import Markdown from '../components/Markdown.jsx';
import Preview from '../components/Preview.jsx';

function Video({ video }) {
  const [play, setPlay] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <section className="mt-4 max-w-2xl" aria-label="Video lesson">
      <div className="card glass aspect-video overflow-hidden">
        {play ? (
          <iframe className="w-100 h-100" src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`} title={video.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group position-relative w-100 h-100" aria-label={`Play video: ${video.title}`}>
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" className="w-100 h-100 object-cover" loading="lazy" />
            <span className="position-absolute inset-0 d-grid place-items-center bg-black-30 transition group-hover-bg-black-15"><PlayCircle size={64} className="text-white drop-shadow" /></span>
          </button>
        )}
      </div>
      <p className="muted mt-1-5 d-flex flex-wrap align-items-center gap-x-2 fs-sm">
        <span>{video.title} · {video.channel}</span>
        <a href={watch} target="_blank" rel="noreferrer" className="d-inline-flex align-items-center gap-1 text-accent">Open on YouTube <ExternalLink size={13} /></a>
      </p>
    </section>
  );
}

function Lesson({ lesson, prev, next, onSelect }) {
  const { user, setUser, fail } = useApp();
  const [code, setCode] = useState(lesson.example['index.html']);
  const [choice, setChoice] = useState(null);
  const [checked, setChecked] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);
  const runnable = lesson.runnable !== false;
  const file = lesson.file ?? 'index.html';
  const done = user.completedLessons.includes(lesson.id);
  const right = choice === lesson.quiz.answer;

  const check = () => {
    setChecked(true);
    if (right && !done) {
      api(`/learn/lessons/${lesson.id}/complete`, { method: 'POST' })
        .then((d) => setUser({ ...user, completedLessons: d.completedLessons }))
        .catch(fail);
    }
  };
  const explain = async () => {
    setBusy(true);
    try {
      const { answer } = await api('/ai', { method: 'POST', body: { action: 'explain', code, language: runnable ? 'html' : 'javascript' } });
      setExplanation(answer);
    } catch (error) {
      fail(error);
    }
    setBusy(false);
  };

  return (
    <article className="min-w-0">
      <h2 className="fs-xl">{lesson.title}</h2>
      <div className="mt-2 max-w-2xl"><Markdown text={lesson.body} /></div>
      {lesson.video && <Video video={lesson.video} />}
      <p className="muted mt-4 mb-1 fs-sm">{runnable ? 'Change the example and watch the result.' : 'A walkthrough of the code. Copy it into your own project and run it with Node.js.'}</p>
      <div className={`card d-grid overflow-hidden ${runnable ? 'xl-grid-cols-2' : 'max-w-3xl'}`}>
        <div className="h-80 min-w-0 border-line max-xl-border-b xl-border-r">
          <Code file={file} path={`lesson/${lesson.id}/${file}`} value={code} onChange={(v) => setCode(v ?? '')} options={{ minimap: { enabled: false }, readOnly: !runnable }} />
        </div>
        {runnable && <div className="h-80"><Preview files={[{ name: 'index.html', content: code }]} /></div>}
      </div>
      <button type="button" className="btn btn-sm mt-2" onClick={explain} disabled={busy}>{busy ? 'Thinking…' : 'Explain this with AI'}</button>
      {explanation && <div className="card mt-2 p-4"><Markdown text={explanation} /></div>}

      <fieldset className="card mt-6 max-w-2xl p-4">
        <legend className="px-1 fw-semibold">{lesson.quiz.question}</legend>
        {lesson.quiz.options.map((option, i) => (
          <label key={option} className="d-flex align-items-center gap-2 py-1">
            <input type="radio" name={lesson.id} checked={choice === i} onChange={() => { setChoice(i); setChecked(false); }} /> {option}
          </label>
        ))}
        <button type="button" className="btn btn-primary btn-sm mt-2" disabled={choice === null} onClick={check}>Check answer</button>
        {checked && <p className={`mt-2 fs-sm ${right ? 'text-ok' : 'text-bad'}`} role="status">{right ? 'Correct. Lesson complete.' : 'Not quite. Read the lesson again and try another answer.'}</p>}
      </fieldset>
      <div className="mt-5 d-flex max-w-2xl justify-content-between gap-2">
        <button type="button" className="btn btn-sm" disabled={!prev} onClick={() => prev && onSelect(prev.id)}><ChevronLeft size={15} />{prev ? prev.title : 'Previous'}</button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!next} onClick={() => next && onSelect(next.id)}>{next ? next.title : 'Next'}<ChevronRight size={15} /></button>
      </div>
    </article>
  );
}

export default function Learn() {
  const { user } = useApp();
  const load = useLoad(() => api('/learn/topics'));
  const [selected, setSelected] = useState(null);
  const lessons = load.data?.topics.flatMap((t) => t.lessons) ?? [];
  const lesson = lessons.find((l) => l.id === selected) ?? lessons.find((l) => !user.completedLessons.includes(l.id)) ?? lessons[0];
  // Keep showing the same lesson after it is marked complete.
  if (lesson && !selected) setSelected(lesson.id);
  const done = lessons.filter((l) => user.completedLessons.includes(l.id)).length;
  const [query, setQuery] = useState('');
  const [videosOnly, setVideosOnly] = useState(false);
  const q = query.trim().toLowerCase();
  const shown = (topic) => topic.lessons.filter((l) => (!videosOnly || l.video) && (!q || `${l.title} ${l.body} ${topic.title}`.toLowerCase().includes(q)));
  const index = lessons.findIndex((l) => l.id === lesson?.id);
  const videoCount = lessons.filter((l) => l.video).length;

  return (
    <div className="page max-w-7xl">
      <h1>Learn with CodePilot</h1>
      <Status load={load} />
      {lesson && (
        <>
          <p className="muted mt-1 fs-sm">{done} of {lessons.length} lessons complete</p>
          <progress className="mt-1 h-1-5 w-100 max-w-sm accent-accent" value={done} max={lessons.length} aria-label="Lesson progress" />
          <div className="mt-5 d-grid gap-6 lg-grid-cols--15rem_1fr">
            <nav aria-label="Lessons" className="space-y-4">
              <div className="position-relative">
                <Search size={14} className="muted pe-none position-absolute left-3 top-1-2 translate-y-1-2" />
                <input type="search" className="input ps-8" placeholder="Search lessons" aria-label="Search lessons" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <label className="d-flex align-items-center gap-2 fs-sm"><input type="checkbox" checked={videosOnly} onChange={(e) => setVideosOnly(e.target.checked)} /> Only lessons with video ({videoCount})</label>
              {load.data.topics.map((topic) => shown(topic).length > 0 && (
                <div key={topic.id}>
                  <h3 className="mb-1 d-flex justify-content-between fs-sm">{topic.title}<span className="muted fw-normal">{topic.lessons.filter((l) => user.completedLessons.includes(l.id)).length}/{topic.lessons.length}</span></h3>
                  {shown(topic).map((l) => (
                    <button key={l.id} type="button" aria-current={l.id === lesson.id} className={`d-flex w-100 align-items-center justify-content-between gap-2 rounded-3 px-2 py-1 text-start fs-sm ${l.id === lesson.id ? 'bg-accent-soft fw-medium' : 'muted hover-bg-sunken'}`} onClick={() => setSelected(l.id)}>
                      <span className="d-flex align-items-center gap-1-5">{l.title}{l.video && <PlayCircle size={13} className="text-accent" aria-label="has video" />}</span>
                      {user.completedLessons.includes(l.id) && <Check size={14} className="text-ok" aria-label="completed" />}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <Lesson key={lesson.id} lesson={lesson} prev={lessons[index - 1]} next={lessons[index + 1]} onSelect={setSelected} />
          </div>
        </>
      )}
    </div>
  );
}
