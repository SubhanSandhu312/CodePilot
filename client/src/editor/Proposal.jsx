import { useState } from 'react';
import { Modal } from '../components/ui.jsx';
import { Diff } from '../components/Code.jsx';

const lines = (text) => (text ? text.replace(/\n$/, '').split('\n') : []);

/* Line counts for the summary. The diff window shows the exact changes. */
function count(before, after) {
  const left = new Map();
  lines(before).forEach((l) => left.set(l, (left.get(l) ?? 0) + 1));
  let added = 0;
  lines(after).forEach((l) => (left.get(l) ? left.set(l, left.get(l) - 1) : added++));
  return { added, removed: [...left.values()].reduce((a, b) => a + b, 0) };
}

/**
 * Changes suggested by the AI. Nothing touches the project until the user accepts.
 * Each change is { name, before, after, state }; null means the file does not exist.
 */
export default function Proposal({ changes, files, busy, onAccept, onReject, onUndo }) {
  const [viewing, setViewing] = useState(null);
  const content = (name) => files.find((f) => f.name.toLowerCase() === name.toLowerCase())?.content ?? null;
  const pending = changes.filter((c) => c.state === 'pending');

  return (
    <div className="card divide-y ">
      {changes.map((change) => {
        const { added, removed } = count(change.before, change.after);
        const stale = change.state === 'pending' && content(change.name) !== change.before;
        return (
          <div key={change.name} className="space-y-1-5 p-2">
            <div className="d-flex align-items-center gap-2 fs-xs">
              <span className="min-w-0 text-truncate font-mono fw-medium">{change.name}</span>
              <span className="muted">{change.before === null ? 'new' : change.after === null ? 'delete' : 'edit'}</span>
              <span className="ms-auto flex-shrink-0 tabular-nums"><span className="text-ok">+{added}</span> <span className="text-bad">−{removed}</span></span>
            </div>
            {stale && <p className="fs-xs text-bad">This file changed after the AI read it. Accepting overwrites those edits.</p>}
            <div className="d-flex flex-wrap align-items-center gap-1">
              <button type="button" className="btn btn-sm" onClick={() => setViewing(change)}>View diff</button>
              {change.state === 'pending' ? (
                <>
                  <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => onAccept([change])}>Accept</button>
                  <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onReject([change])}>Reject</button>
                </>
              ) : (
                <>
                  <span className={`fs-xs ${change.state === 'accepted' ? 'text-ok' : 'muted'}`} role="status">{change.state === 'accepted' ? 'Applied' : 'Rejected'}</span>
                  {change.state === 'accepted' && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onUndo(change)}>Undo</button>}
                </>
              )}
            </div>
          </div>
        );
      })}
      {pending.length > 1 && (
        <div className="d-flex gap-1 p-2">
          <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => onAccept(pending)}>Accept all</button>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onReject(pending)}>Reject all</button>
        </div>
      )}
      {viewing && (
        <Modal wide title={`Changes to ${viewing.name}`} onClose={() => setViewing(null)}>
          <p className="muted mb-2 fs-sm">Left: before. Right: suggested.</p>
          <Diff file={viewing.name} before={viewing.before ?? ''} after={viewing.after ?? ''} />
        </Modal>
      )}
    </div>
  );
}
