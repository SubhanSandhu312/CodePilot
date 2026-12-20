import { Modal } from '../components/ui.jsx';

export default function ErrorDetective({ report, onClose, onOpen, onFix }) {
  return (
    <Modal title="Error detective" onClose={onClose}>
      <div className="space-y-3 fs-sm">
        <p className="fw-medium">{report.plain}</p>
        {report.cause && <p><span className="muted">Root cause: </span>{report.cause}</p>}
        <p className="break-words font-mono fs-xs text-bad">{report.error}</p>
        {report.file && (
          <div>
            <button type="button" className="font-mono fs-xs text-accent text-decoration-underline" onClick={() => onOpen(report.file, report.line)}>{report.file}{report.line ? ` line ${report.line}` : ''}</button>
            {report.excerpt.length > 0 && (
              <pre className="mt-1 overflow-x-auto rounded-2 bg-sunken p-2 font-mono fs-xs">
                {report.excerpt.map((l) => <div key={l.number} className={l.number === report.line ? 'bg-accent-soft fw-semibold' : ''}>{String(l.number).padStart(3)}  {l.text}</div>)}
              </pre>
            )}
          </div>
        )}
        <div>
          <p className="muted">Ways to fix it</p>
          <ul className="list-disc ps-5">{report.fixes.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onFix}>Preview a fix with AI</button>
        <p className="muted fs-xs">Nothing changes until you accept it.</p>
      </div>
    </Modal>
  );
}
