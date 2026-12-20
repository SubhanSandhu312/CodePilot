import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Monitor, MousePointerClick, Move, Play, RotateCw, Smartphone, Tablet } from 'lucide-react';
import { buildPreview, findPage } from '../lib/preview.js';
import { describeMove } from '../lib/moveCode.js';

const DEVICES = [['Desktop', '100%', Monitor], ['Tablet', '768px', Tablet], ['Mobile', '375px', Smartphone]];

const label = (m) => `<${m.tag}${m.id ? ` #${m.id}` : ''}${m.classes?.[0] ? ` .${m.classes[0]}` : ''}>`;

/**
 * Live preview with console. `onFix(errorText)` adds an "Investigate" button to errors.
 * `onPlanMove(move, page)` and `onApplyMove(plan)` turn on "Drag to code": drag an element,
 * then choose to write the new position into the project files.
 */
export default function Preview({ files, activeFile, onFix, onInspect, onPlanMove, onApplyMove, onAskMove, autoStart = true }) {
  const [inspecting, setInspecting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [move, setMove] = useState(null);
  const [moveState, setMoveState] = useState({ busy: false, error: '' });
  const [auto, setAuto] = useState(autoStart);
  const [shown, setShown] = useState(() => ({ files: autoStart ? files : null, run: 0 }));
  const [page, setPage] = useState(activeFile?.endsWith('.html') ? activeFile : 'index.html');
  const [width, setWidth] = useState('100%');
  const [logs, setLogs] = useState([]);
  const frame = useRef(null);
  const box = useRef(null);
  const latest = useRef(files);
  latest.current = files;

  useEffect(() => {
    if (activeFile?.endsWith('.html')) setPage(activeFile);
  }, [activeFile]);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = setTimeout(() => setShown((s) => (s.files === files ? s : { ...s, files })), 600);
    return () => clearTimeout(timer);
  }, [files, auto]);

  const source = useMemo(() => (shown.files ? buildPreview(shown.files, page) : ''), [shown.files, page]);
  const current = shown.files && findPage(shown.files, page);
  const picked = useRef(null);
  picked.current = (element) => onInspect?.({ ...element, page: current?.name });
  const tell = () => frame.current?.contentWindow?.postMessage({ source: 'codepilot-parent', inspect: inspecting, drag: dragging }, '*');
  useEffect(tell, [inspecting, dragging]); // eslint-disable-line react-hooks/exhaustive-deps
  const planner = useRef(null);
  planner.current = (data) => setMove({ data, plan: onPlanMove(data, current?.name) });

  useEffect(() => {
    setLogs([]);
    setMove(null);
  }, [source, shown.run]);

  useEffect(() => {
    const receive = (event) => {
      if (event.source !== frame.current?.contentWindow || event.data?.source !== 'codepilot') return;
      const { navigate, level, text, element, move: moved } = event.data;
      if (element) return picked.current(element);
      if (moved) return planner.current(moved);
      if (navigate) setPage(navigate.replace(/^(\.\/|\/)/, '').split(/[?#]/)[0]);
      else setLogs((list) => [...list.slice(-199), { level, text: String(text).slice(0, 2000) }]);
    };
    addEventListener('message', receive);
    return () => removeEventListener('message', receive);
  }, []);

  const run = () => setShown((s) => ({ files: latest.current, run: s.run + 1 }));
  const toggleDrag = () => {
    setDragging((v) => !v);
    setInspecting(false);
    setMove(null);
  };
  const post = (message) => frame.current?.contentWindow?.postMessage({ source: 'codepilot-parent', ...message }, '*');
  const undo = () => {
    post({ undoMove: true });
    setMove(null);
    setMoveState({ busy: false, error: '' });
  };
  const update = async () => {
    setMoveState({ busy: true, error: '' });
    try {
      await onApplyMove(move.plan);
      setMove(null);
      setMoveState({ busy: false, error: '' });
      // Reload so the page shows the result of the code, not just the dragged position.
      setTimeout(run, 120);
    } catch (error) {
      setMoveState({ busy: false, error: error.message });
    }
  };
  const askAI = () => {
    onAskMove(move.data, current?.name);
    undo();
  };

  return (
    <div ref={box} className="d-flex h-100 min-h-0 flex-column bg-surface">
      <div className="d-flex flex-wrap align-items-center gap-1 border-bottom border-line px-2 py-1">
        <button type="button" className="btn btn-primary btn-sm" onClick={run}><Play size={14} /> Run</button>
        <label className="muted d-flex align-items-center gap-1 px-1 fs-xs"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto</label>
        <button type="button" className="btn btn-icon" aria-label="Reload preview" title="Reload preview" onClick={() => setShown((s) => ({ ...s, run: s.run + 1 }))}><RotateCw size={15} /></button>
        <span className="muted text-truncate font-mono fs-xs">{current?.name ?? ''}</span>
        <div className="ms-auto d-flex">
          {onInspect && <button type="button" className={`btn btn-icon ${inspecting ? 'btn-on' : ''}`} aria-label="Explain an element" aria-pressed={inspecting} title="Click an element to explain it" onClick={() => { setInspecting((v) => !v); setDragging(false); setMove(null); }}><MousePointerClick size={15} /></button>}
          {onPlanMove && <button type="button" className={`btn btn-icon ${dragging ? 'btn-on' : ''}`} aria-label="Drag elements to move them" aria-pressed={dragging} title="Drag an element, then update the code to match" onClick={toggleDrag}><Move size={15} /></button>}
          {DEVICES.map(([name, size, Icon]) => (
            <button key={name} type="button" className={`btn btn-icon ${width === size ? 'btn-on' : ''}`} aria-label={`${name} width`} aria-pressed={width === size} title={name} onClick={() => setWidth(size)}><Icon size={15} /></button>
          ))}
          <button type="button" className="btn btn-icon" aria-label="Full screen" title="Full screen" onClick={() => box.current.requestFullscreen?.()}><Maximize size={15} /></button>
        </div>
      </div>
      <div className="position-relative min-h-0 flex-1">
        <div className="position-absolute inset-0 overflow-auto bg-sunken">
          {shown.files ? (
            <iframe
              key={shown.run}
              ref={frame}
              title="Live preview"
              sandbox="allow-scripts allow-forms allow-modals"
              srcDoc={source}
              onLoad={tell}
              className="mx-auto d-block h-100 border-0 bg-white"
              style={{ width, maxWidth: '100%' }}
            />
          ) : <p className="muted p-6 text-center fs-sm">Press Run to see the page.</p>}
        </div>
        {dragging && !move && <p className="pe-none position-absolute inset-x-2 bottom-2 rounded-xl border border-line bg-surface px-3 py-1-5 text-center fs-xs shadow-sm">Drag any element to move it. Then choose whether to update the code.</p>}
        {move && (
          <div className="position-absolute inset-x-2 bottom-2 z-10 rounded-xl border border-line bg-surface p-3 fs-sm shadow-lg" role="status">
            <p><b className="font-mono">{label(move.data)}</b> moved {describeMove(move.data)}</p>
            {move.plan.ok
              ? <p className="muted mt-0-5 break-words font-mono fs-xs">Will write {move.plan.summary}</p>
              : <p className="mt-0-5 fs-xs text-warn">{move.plan.reason}</p>}
            {moveState.error && <p className="error mt-1" role="alert">{moveState.error}</p>}
            <div className="mt-2 d-flex flex-wrap gap-1">
              {move.plan.ok
                ? <button type="button" className="btn btn-primary btn-sm" disabled={moveState.busy} onClick={update}>{moveState.busy ? 'Updating…' : 'Update code'}</button>
                : onAskMove && <button type="button" className="btn btn-primary btn-sm" onClick={askAI}>Ask AI to do it</button>}
              <button type="button" className="btn btn-sm" disabled={moveState.busy} onClick={undo}>Undo</button>
            </div>
          </div>
        )}
      </div>
      <div className="d-flex h-36 flex-shrink-0 flex-column border-top border-line">
        <div className="d-flex align-items-center justify-content-between px-2 py-0-5 fs-xs">
          <span className="muted">Console {logs.length > 0 && `(${logs.length})`}</span>
          <button type="button" className="muted hover-text-text" onClick={() => setLogs([])}>Clear</button>
        </div>
        <ul className="min-h-0 flex-1 overflow-auto font-mono fs-xs" aria-label="Console output">
          {logs.map((log, i) => (
            <li key={i} className={`d-flex gap-2 border-top border-line px-2 py-1 ${log.level === 'error' ? 'text-bad' : log.level === 'warn' ? 'text-warn' : ''}`}>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{log.text}</span>
              {onFix && log.level === 'error' && <button type="button" className="btn btn-sm font-sans" onClick={() => onFix(log.text)}>Investigate</button>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
