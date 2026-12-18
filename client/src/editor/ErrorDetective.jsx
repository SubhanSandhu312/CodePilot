import { Modal } from '../components/ui.jsx';

export default function ErrorDetective({ report, onClose, onOpen, onFix }) {
  return (
    <Modal title="Error detective" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p className="font-medium">{report.plain}</p>
        {report.cause && <p><span className="muted">Root cause: </span>{report.cause}</p>}
        <p className="break-words font-mono text-xs text-bad">{report.error}</p>
        {report.file && (
          <div>
            <button type="button" className="font-mono text-xs text-accent underline" onClick={() => onOpen(report.file, report.line)}>{report.file}{report.line ? ` line ${report.line}` : ''}</button>
            {report.excerpt.length > 0 && (
              <pre className="mt-1 overflow-x-auto rounded-md bg-sunken p-2 font-mono text-xs">
                {report.excerpt.map((l) => <div key={l.number} className={l.number === report.line ? 'bg-accent-soft font-semibold' : ''}>{String(l.number).padStart(3)}  {l.text}</div>)}
              </pre>
            )}
          </div>
        )}
        <div>
          <p className="muted">Ways to fix it</p>
          <ul className="list-disc pl-5">{report.fixes.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onFix}>Preview a fix with AI</button>
        <p className="muted text-xs">Nothing changes until you accept it.</p>
      </div>
    </Modal>
  );
}
