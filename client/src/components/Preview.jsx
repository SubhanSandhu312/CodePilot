import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Monitor, MousePointerClick, Play, RotateCw, Smartphone, Tablet } from 'lucide-react';
import { buildPreview, findPage } from '../lib/preview.js';

const DEVICES = [['Desktop', '100%', Monitor], ['Tablet', '768px', Tablet], ['Mobile', '375px', Smartphone]];

/** Live preview with console. `onFix(errorText)` adds an "Investigate" button to errors. */
export default function Preview({ files, activeFile, onFix, onInspect, autoStart = true }) {
  const [inspecting, setInspecting] = useState(false);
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
  const tell = () => frame.current?.contentWindow?.postMessage({ source: 'codepilot-parent', inspect: inspecting }, '*');
  useEffect(tell, [inspecting]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setLogs([]), [source, shown.run]);

  useEffect(() => {
    const receive = (event) => {
      if (event.source !== frame.current?.contentWindow || event.data?.source !== 'codepilot') return;
      const { navigate, level, text, element } = event.data;
      if (element) return picked.current(element);
      if (navigate) setPage(navigate.replace(/^(\.\/|\/)/, '').split(/[?#]/)[0]);
      else setLogs((list) => [...list.slice(-199), { level, text: String(text).slice(0, 2000) }]);
    };
    addEventListener('message', receive);
    return () => removeEventListener('message', receive);
  }, []);

  const run = () => setShown((s) => ({ files: latest.current, run: s.run + 1 }));

  return (
    <div ref={box} className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1">
        <button type="button" className="btn btn-primary btn-sm" onClick={run}><Play size={14} /> Run</button>
        <label className="muted flex items-center gap-1 px-1 text-xs"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto</label>
        <button type="button" className="btn btn-icon" aria-label="Reload preview" title="Reload preview" onClick={() => setShown((s) => ({ ...s, run: s.run + 1 }))}><RotateCw size={15} /></button>
        <span className="muted truncate font-mono text-xs">{current?.name ?? ''}</span>
        <div className="ml-auto flex">
          {onInspect && <button type="button" className={`btn btn-icon ${inspecting ? 'btn-on' : ''}`} aria-label="Explain an element" aria-pressed={inspecting} title="Click an element to explain it" onClick={() => setInspecting((v) => !v)}><MousePointerClick size={15} /></button>}
          {DEVICES.map(([name, size, Icon]) => (
            <button key={name} type="button" className={`btn btn-icon ${width === size ? 'btn-on' : ''}`} aria-label={`${name} width`} aria-pressed={width === size} title={name} onClick={() => setWidth(size)}><Icon size={15} /></button>
          ))}
          <button type="button" className="btn btn-icon" aria-label="Full screen" title="Full screen" onClick={() => box.current.requestFullscreen?.()}><Maximize size={15} /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-sunken">
        {shown.files ? (
          <iframe
            key={shown.run}
            ref={frame}
            title="Live preview"
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={source}
            onLoad={tell}
            className="mx-auto block h-full border-0 bg-white"
            style={{ width, maxWidth: '100%' }}
          />
        ) : <p className="muted p-6 text-center text-sm">Press Run to see the page.</p>}
      </div>
      <div className="flex h-36 shrink-0 flex-col border-t border-line">
        <div className="flex items-center justify-between px-2 py-0.5 text-xs">
          <span className="muted">Console {logs.length > 0 && `(${logs.length})`}</span>
          <button type="button" className="muted hover:text-text" onClick={() => setLogs([])}>Clear</button>
        </div>
        <ul className="min-h-0 flex-1 overflow-auto font-mono text-xs" aria-label="Console output">
          {logs.map((log, i) => (
            <li key={i} className={`flex gap-2 border-t border-line px-2 py-1 ${log.level === 'error' ? 'text-bad' : log.level === 'warn' ? 'text-warn' : ''}`}>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{log.text}</span>
              {onFix && log.level === 'error' && <button type="button" className="btn btn-sm font-sans" onClick={() => onFix(log.text)}>Investigate</button>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
