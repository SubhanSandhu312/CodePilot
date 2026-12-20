const NAMES = { planner: 'Planner', coder: 'Coder', tester: 'Tester', reviewer: 'Reviewer', tutor: 'Tutor' };
const MARK = { ok: '✓', issues: '↺', skipped: '–' };

/** What the team of agents did for one answer: who ran, how many rounds, and what they found. */
export default function AgentTrace({ agents }) {
  if (!agents?.trace?.length) return null;
  const { trace, rounds, approved, concerns } = agents;
  return (
    <details className="card fs-xs">
      <summary className="cursor-pointer px-3 py-2">
        <span className="fw-medium">{trace.filter((t) => t.agent === 'coder').length > 1 ? `Reviewed in ${rounds} rounds` : 'Planned, written and reviewed'}</span>
        <span className="muted"> · {approved ? 'approved' : 'needs your check'}</span>
      </summary>
      <ol className="space-y-1-5 border-top border-line px-3 py-2">
        {trace.map((t, i) => (
          <li key={i} className="d-flex gap-2">
            <span className={`w-4 flex-shrink-0 text-center fw-semibold ${t.status === 'ok' ? 'text-ok' : t.status === 'issues' ? 'text-warn' : 'muted'}`} aria-hidden="true">{MARK[t.status]}</span>
            <span className="min-w-0 flex-1">
              <b>{NAMES[t.agent]}{t.round ? ` · round ${t.round}` : ''}</b>
              {t.via && <span className="muted"> · {t.via.replace('gemini:', 'Gemini ')}{t.ms ? ` · ${(t.ms / 1000).toFixed(1)}s` : ''}</span>}
              <span className="muted d-block whitespace-pre-wrap break-words">{(t.note || '').slice(0, 400)}</span>
            </span>
          </li>
        ))}
      </ol>
      {!approved && concerns?.length > 0 && <p className="border-top border-line px-3 py-2 text-warn">Still open after {rounds} rounds: {concerns.join(' ')}</p>}
    </details>
  );
}
