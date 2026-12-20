import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

/** Loads data and exposes { data, error, loading, reload, setData }. */
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const run = ++latest.current;
    try {
      const data = await loader();
      if (run === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (run === latest.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setState({ data: null, error: null, loading: true });
    reload();
  }, [reload]);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload, setData };
}

export function Status({ load }) {
  if (load.loading) return <p className="muted py-10 text-center">Loading…</p>;
  if (load.error && !load.data) {
    return (
      <div className="py-10 text-center">
        <p className="error">{load.error.message}</p>
        <button type="button" className="btn mt-3" onClick={load.reload}>Try again</button>
      </div>
    );
  }
  return null;
}

export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className={`card m-auto max-h--90vh w--calc-100--2rem p-0 text-text backdrop-bg-black-50 ${wide ? 'max-w-5xl' : 'max-w-md'}`}
    >
      <div className="d-flex align-items-center justify-content-between border-bottom border-line px-4 py-3">
        <h2>{title}</h2>
        <button type="button" className="btn btn-icon" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="d-block">
      <span className="mb-1 d-block fs-sm fw-medium">{label}</span>
      {children}
      {hint && <span className="muted mt-1 d-block fs-xs">{hint}</span>}
    </label>
  );
}

/** A form that disables itself while submitting and shows the error from the server. */
export function Form({ onSubmit, submit, children, className = 'space-y-3', danger = false }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const handle = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await onSubmit(Object.fromEntries(new FormData(form)), form);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  return (
    <form onSubmit={handle} className={className}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>{busy ? 'Please wait…' : submit}</button>
    </form>
  );
}

/** Asks for one value or a confirmation. `ask` is { title, label, value, message, action, danger, run }. */
export function Ask({ ask, onClose }) {
  if (!ask) return null;
  return (
    <Modal title={ask.title} onClose={onClose}>
      <Form submit={ask.action || 'Save'} danger={ask.danger} onSubmit={async ({ value }) => { await ask.run(value?.trim()); onClose(); }}>
        {ask.message && <p className="muted fs-sm">{ask.message}</p>}
        {ask.label && (
          <Field label={ask.label}>
            <input name="value" className="input" defaultValue={ask.value} autoFocus required={!ask.optional} maxLength={ask.max || 80} />
          </Field>
        )}
      </Form>
    </Modal>
  );
}

export const when = (date) => {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
