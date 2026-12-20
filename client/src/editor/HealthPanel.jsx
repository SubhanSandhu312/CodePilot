import { useState } from 'react';
import { api } from '../lib/api.js';
import { Status, useLoad } from '../components/ui.jsx';

const TONE = { error: 'text-bad', warning: 'text-warn', tip: 'muted' };
const COST = { error: 12, warning: 5, tip: 2 };
const CATEGORIES = ['Bugs', 'Readability', 'Naming', 'Duplicate code', 'Validation', 'Mobile', 'Accessibility', 'Organisation', 'Colour', 'Spacing', 'Typography', 'Navigation'];
const DESIGN = ['Colour', 'Spacing', 'Typography', 'Navigation', 'Mobile', 'Accessibility'];

const stored = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const keep = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows may refuse storage; the choice then lasts until reload.
  }
};

const list = (issues) => issues.map((i) => `- ${i.file ? `${i.file}: ` : ''}${i.title}. ${i.advice}`).join('\n');

/** Project review and design critic. The checks are rules; only the buttons that say AI use it. */
export default function HealthPanel({ projectId, projectName, flush, onOpen, onAskAI }) {
  const [view, setView] = useState('submission');
  const [skipped, setSkipped] = useState(() => stored('codepilot-review-skip', []));
  const [own, setOwn] = useState(() => stored('codepilot-review-own', ''));
  const report = useLoad(async () => {
    await flush();
    return api(`/projects/${projectId}/health`);
  }, [projectId]);

  const wanted = view === 'design' ? DESIGN : CATEGORIES.filter((c) => !skipped.includes(c));
  const issues = (report.data?.issues ?? []).filter((i) => wanted.includes(i.category));
  const score = Math.max(0, 100 - issues.reduce((n, i) => n + COST[i.level], 0));
  const points = own.split('\n').map((l) => l.trim()).filter(Boolean);

  const toggle = (category) => {
    const next = skipped.includes(category) ? skipped.filter((c) => c !== category) : [...skipped, category];
    setSkipped(next);
    keep('codepilot-review-skip', next);
  };
  const download = () => {
    const sections = wanted.map((c) => {
      const found = issues.filter((i) => i.category === c);
      return `## ${c}\n\n${found.length ? list(found) : 'No problems found.'}`;
    });
    const text = `# Review of ${projectName}\n\nScore: ${score}/100 (automated estimate)\n\n${sections.join('\n\n')}${points.length ? `\n\n## Assignment checklist\n\n${points.map((p) => `- [ ] ${p}`).join('\n')}` : ''}\n`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    link.download = 'review.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const fix = (found, label) => onAskAI({ action: 'edit', label, question: `Fix only these problems and change nothing else:\n${list(found).slice(0, 2500)}` });

  return (
    <div className="h-100 overflow-auto p-3 fs-sm">
      <div className="mb-3 d-flex flex-wrap gap-1">
        {[['submission', 'Review my project'], ['design', 'Design critic']].map(([id, label]) => (
          <button key={id} type="button" className={`btn btn-sm ${view === id ? 'btn-on' : ''}`} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
        ))}
        <button type="button" className="btn btn-sm" onClick={report.reload}>Check again</button>
      </div>
      <Status load={report} />
      {report.data && (
        <>
          <p><span className="fs-3xl fw-semibold">{score}</span><span className="muted"> / 100</span></p>
          <p className="muted mb-2 fs-xs">An automated estimate to guide you, not a formal quality or security review.</p>

          {view === 'submission' ? (
            <details className="card mb-3 p-2">
              <summary className="cursor-pointer fs-xs fw-medium">Checklist</summary>
              <div className="mt-2 d-grid grid-cols-2 gap-1 fs-xs">
                {CATEGORIES.map((c) => <label key={c} className="d-flex align-items-center gap-1"><input type="checkbox" checked={!skipped.includes(c)} onChange={() => toggle(c)} /> {c}</label>)}
              </div>
              <label className="mt-2 d-block fs-xs">Your assignment requirements, one per line
                <textarea className="input mt-1" rows={3} maxLength={800} value={own} placeholder={'Has a contact form\nUses semantic HTML'} onChange={(e) => { setOwn(e.target.value); keep('codepilot-review-own', e.target.value); }} />
              </label>
              <button type="button" className="btn btn-sm mt-1" disabled={!points.length} onClick={() => onAskAI({ action: 'chat', label: 'Check my assignment requirements', question: `For each requirement say Met or Not met with one short reason:\n${points.join('\n')}` })}>Check these with AI</button>
            </details>
          ) : (
            <button type="button" className="btn btn-sm mb-3" onClick={() => onAskAI({ action: 'edit', label: 'Improve the design', only: /\.(html|css)$/i, question: 'Act as a design critic. Improve colour contrast, spacing, typography, layout balance, mobile layout and navigation. In the explanation list each problem you fixed.' })}>Ask the AI critic for improvements</button>
          )}

          <div className="mb-2 d-flex flex-wrap gap-1">
            {issues.length > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => fix(issues, `Fix ${issues.length} review points`)}>Apply suggestions with AI</button>}
            <button type="button" className="btn btn-sm" onClick={download}>Download report</button>
          </div>
          {issues.length === 0 && <p>No problems found.</p>}
          <ul className="space-y-2">
            {issues.map((issue, i) => (
              <li key={i} className="card p-2">
                <p className="muted fs-xs">{issue.category}</p>
                <p className={`fw-medium ${TONE[issue.level]}`}>{issue.title}</p>
                <p className="muted fs-xs">{issue.advice}</p>
                <div className="mt-1 d-flex align-items-center gap-2">
                  {issue.file && <button type="button" className="font-mono fs-xs text-accent text-decoration-underline" onClick={() => onOpen(issue.file)}>{issue.file}</button>}
                  <button type="button" className="btn btn-sm ms-auto" onClick={() => fix([issue], `Fix: ${issue.title}`)}>Fix with AI</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
