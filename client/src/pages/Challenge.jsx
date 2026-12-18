import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { Status, useLoad } from '../components/ui.jsx';
import Code from '../components/Code.jsx';
import Markdown from '../components/Markdown.jsx';
import Preview from '../components/Preview.jsx';
import { runTests } from '../lib/runTests.js';

function Solve({ data }) {
  const { challenge, lastCode } = data;
  const { user, setUser, fail } = useApp();
  const file = challenge.kind === 'js' ? 'solution.js' : 'index.html';
  const [code, setCode] = useState(lastCode ?? challenge.starter);
  const [outcome, setOutcome] = useState(null);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState(data.done);

  const run = async (submit) => {
    setBusy(submit ? 'submit' : 'run');
    try {
      const result = await runTests(code, challenge);
      setOutcome(result);
      if (submit) {
        const saved = await api(`/learn/challenges/${challenge.slug}/submit`, { method: 'POST', body: { code, results: result.results.map((r) => r.pass) } });
        if (saved.passed) {
          setDone(true);
          if (!user.completedChallenges.includes(challenge.slug)) setUser({ ...user, completedChallenges: [...user.completedChallenges, challenge.slug] });
        }
        setOutcome({ ...result, submitted: saved });
      }
    } catch (error) {
      fail(error);
    }
    setBusy('');
  };

  const getHint = async () => {
    setBusy('hint');
    try {
      const { answer } = await api('/ai', { method: 'POST', body: { action: 'hint', code, question: `Challenge: ${challenge.title}. ${challenge.instructions}` } });
      setHint(answer);
    } catch (error) {
      fail(error);
    }
    setBusy('');
  };

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[20rem_1fr]">
      <div className="space-y-4">
        <div className="card p-4"><Markdown text={challenge.instructions} /></div>
        {done && <p className="text-ok">You have passed this challenge.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => run(false)}>{busy === 'run' ? 'Testing…' : 'Run tests'}</button>
          <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => run(true)}>{busy === 'submit' ? 'Submitting…' : 'Submit'}</button>
          <button type="button" className="btn" disabled={Boolean(busy)} onClick={getHint}>{busy === 'hint' ? 'Thinking…' : 'AI hint'}</button>
          <button type="button" className="btn" onClick={() => { setCode(challenge.starter); setOutcome(null); }}>Reset code</button>
        </div>
        {hint && <div className="card bg-accent-soft p-3 text-sm"><Markdown text={hint} /></div>}
        <div aria-live="polite">
          {outcome?.submitted && <p className={`mb-2 font-semibold ${outcome.submitted.passed ? 'text-ok' : 'text-bad'}`}>{outcome.submitted.passed ? 'All tests passed.' : `${outcome.submitted.passedCount} of ${outcome.submitted.total} tests passed.`}</p>}
          <ul className="space-y-1 text-sm">
            {outcome?.results.map((r, i) => (
              <li key={i} className="card px-3 py-1.5">
                <span className={r.pass ? 'text-ok' : 'text-bad'}>{r.pass ? 'Pass' : 'Fail'}</span> <span className="font-mono text-xs break-all">{r.name}</span>
                {r.detail && <p className="muted text-xs break-all">{r.detail}</p>}
              </li>
            ))}
          </ul>
          {outcome?.logs.length > 0 && <pre className="mt-2 overflow-auto rounded-md bg-sunken p-2 font-mono text-xs">{outcome.logs.join('\n')}</pre>}
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="card h-[26rem] overflow-hidden">
          <Code file={file} path={`challenge/${challenge.slug}/${file}`} value={code} onChange={(v) => setCode(v ?? '')} options={{ minimap: { enabled: false } }} />
        </div>
        {challenge.kind === 'dom' && <div className="card h-80 overflow-hidden"><Preview files={[{ name: 'index.html', content: code }]} /></div>}
      </div>
    </div>
  );
}

export default function Challenge() {
  const { slug } = useParams();
  const load = useLoad(() => api(`/learn/challenges/${slug}`), [slug]);
  return (
    <div className="page !max-w-7xl">
      <Link to="/challenges" className="muted text-sm">All challenges</Link>
      <Status load={load} />
      {load.data && (
        <>
          <h1 className="mt-1">{load.data.challenge.title} <span className="tag capitalize">{load.data.challenge.difficulty}</span></h1>
          <Solve key={slug} data={load.data} />
        </>
      )}
    </div>
  );
}
