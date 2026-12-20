import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { MonacoBinding } from 'y-monaco';
import { ArrowLeft, Columns2, Download, Rows2, Share2, WandSparkles, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../app-context.jsx';
import { ThemeButton } from '../components/Shell.jsx';
import { Ask, Status, useLoad } from '../components/ui.jsx';
import Code from '../components/Code.jsx';
import Preview from '../components/Preview.jsx';
import { monaco } from '../lib/monaco.js';
import { downloadZip, formatCode } from '../lib/files.js';
import { useProjectFiles } from '../editor/useProjectFiles.js';
import FileTree from '../editor/FileTree.jsx';
import AIPanel from '../editor/AIPanel.jsx';
import VersionsPanel from '../editor/VersionsPanel.jsx';
import HealthPanel from '../editor/HealthPanel.jsx';
import ShareDialog from '../editor/ShareDialog.jsx';
import InspectPanel from '../editor/InspectPanel.jsx';
import ErrorDetective from '../editor/ErrorDetective.jsx';
import { investigate } from '../lib/errors.js';
import { describeMove, planMove } from '../lib/moveCode.js';

const STATUS = { saved: 'Saved', unsaved: 'Unsaved changes', saving: 'Saving…', error: 'Not saved, retrying', live: 'Live', connecting: 'Connecting…', offline: 'Offline, reconnecting' };
const LAYOUTS = [['split', 'Code and preview side by side', Columns2], ['stack', 'Preview under code', Rows2]];

function useNarrow() {
  const query = '(max-width: 900px)';
  const [narrow, setNarrow] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const change = () => setNarrow(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return narrow;
}

/* Colours for other people's cursors. */
function RemoteCursors({ awareness }) {
  const [peers, setPeers] = useState([]);
  useEffect(() => {
    const update = () => setPeers([...awareness.getStates()].filter(([id, s]) => id !== awareness.clientID && s.user));
    awareness.on('change', update);
    update();
    return () => awareness.off('change', update);
  }, [awareness]);
  return (
    <>
      <style>{peers.map(([id, { user }]) => `.yRemoteSelection-${id}{background:${user.color}33}.yRemoteSelectionHead-${id}{border-left:2px solid ${user.color}}`).join('')}</style>
      {peers.map(([id, { user }]) => <span key={id} className="tag" style={{ borderColor: user.color }}>{user.name}</span>)}
    </>
  );
}

function Workbench({ project, patchProject, reload, sharing, setSharing }) {
  const { user, prefs, setPrefs, fail, notify } = useApp();
  const narrow = useNarrow();
  const live = project.shared;
  const { files, status, session, setContent, reset, flush } = useProjectFiles(project.id, project.files, live, {
    user,
    onProjectClosed: reload,
  });
  const first = project.files.find((f) => f.name === 'index.html')?.name ?? project.files[0]?.name;
  const [tabs, setTabs] = useState(first ? [first] : []);
  const [active, setActive] = useState(first ?? null);
  const [layout, setLayout] = useState('split');
  const [show, setShow] = useState({ files: true, preview: true });
  const [side, setSide] = useState(null);
  const [view, setView] = useState('code');
  const [ask, setAsk] = useState(null);
  const [mounted, setMounted] = useState(null);
  const [aiRequest, setAiRequest] = useState(null);
  const [element, setElement] = useState(null);
  const [problem, setProblem] = useState(null);
  const jump = useRef(null);
  const [aiUsed, setAiUsed] = useState(false);
  useEffect(() => {
    if (side === 'ai') setAiUsed(true);
  }, [side]);
  const editorRef = useRef(null);
  const filesRef = useRef(files);
  filesRef.current = files;
  const activeRef = useRef(active);
  activeRef.current = active;

  const current = files.find((f) => f.name === active);
  const modelPath = (name) => `${project.id}/${name}`;

  // Files can disappear or be renamed (here or by a collaborator).
  useEffect(() => {
    const names = new Set(files.map((f) => f.name));
    if (tabs.every((t) => names.has(t)) && (active === null ? files.length === 0 : names.has(active))) return;
    const left = tabs.filter((t) => names.has(t));
    const next = names.has(active) ? active : left.at(-1) ?? files[0]?.name ?? null;
    setTabs(next && !left.includes(next) ? [...left, next] : left);
    setActive(next);
  }, [files, tabs, active]);

  // Bind the visible editor model to the shared document.
  useEffect(() => {
    if (!session || !mounted || !active) return undefined;
    const model = mounted.getModel();
    const text = session.doc.getMap('files').get(active);
    if (!model || !text) return undefined;
    const binding = new MonacoBinding(text, model, new Set([mounted]), session.awareness);
    return () => binding.destroy();
  }, [session, mounted, active]);

  useEffect(() => () => {
    monaco.editor.getModels().filter((m) => m.uri.path.startsWith(`/${project.id}/`)).forEach((m) => m.dispose());
  }, [project.id]);

  const open = (name) => {
    setTabs((t) => (t.includes(name) ? t : [...t, name]));
    setActive(name);
    setView('code');
  };
  const closeTab = (name) => {
    const left = tabs.filter((t) => t !== name);
    setTabs(left);
    if (name === active) {
      if (left.length) setActive(left.at(-1));
      else setTabs([name]);
    }
  };

  const writeEditor = (text, range) => {
    const editor = editorRef.current;
    if (!editor?.getModel()) return notify('Open a file first', true);
    editor.pushUndoStop();
    editor.executeEdits('codepilot', [{ range: range ?? editor.getSelection(), text, forceMoveMarkers: true }]);
    editor.pushUndoStop();
    editor.focus();
    setView('code');
  };

  const bridge = {
    current: () => filesRef.current.find((f) => f.name === activeRef.current),
    selection: () => {
      const editor = editorRef.current;
      const selection = editor?.getSelection();
      return selection && !selection.isEmpty() ? editor.getModel().getValueInRange(selection) : '';
    },
    files: () => filesRef.current.map((f) => ({ name: f.name, content: f.content.slice(0, 200_000) })),
    insert: (code) => writeEditor(code),
    replace: (code) => writeEditor(`${code}\n`, editorRef.current?.getModel()?.getFullModelRange()),
  };

  const format = useCallback(async () => {
    const editor = editorRef.current;
    const name = activeRef.current;
    if (!editor?.getModel() || !name) return;
    try {
      const before = editor.getValue();
      const after = await formatCode(name, before, prefs.tabSize);
      if (after !== before && activeRef.current === name && editor.getValue() === before) {
        editor.executeEdits('format', [{ range: editor.getModel().getFullModelRange(), text: after }]);
      }
    } catch (error) {
      notify(`Cannot format: ${error.message.split('\n')[0]}`, true);
    }
  }, [prefs.tabSize, notify]);

  const save = () => (live ? notify('Changes are saved automatically') : flush().then(() => notify('Saved')));

  useEffect(() => {
    const keys = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      if (event.shiftKey) format();
      else save();
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  });

  // File operations go through the server, which also updates the live document.
  const fileCall = async (path, options) => {
    await flush();
    const { project: updated } = await api(`/projects/${project.id}/files${path}`, options);
    reset(updated.files);
    return updated;
  };

  const createFile = () => setAsk({
    title: 'New file', label: 'File name', value: 'page.html', action: 'Create',
    run: async (name) => {
      await fileCall('', { method: 'POST', body: { name } });
      open(name);
    },
  });
  const renameFile = (from) => setAsk({
    title: 'Rename file', label: 'File name', value: from, action: 'Rename',
    run: async (to) => {
      if (to === from) return;
      await fileCall('', { method: 'PATCH', body: { from, to } });
      setTabs((t) => t.map((n) => (n === from ? to : n)));
      if (active === from) setActive(to);
    },
  });
  const deleteFile = (name) => setAsk({
    title: 'Delete file', message: `Delete ${name}? This cannot be undone unless you saved a version.`, action: 'Delete', danger: true,
    run: () => fileCall(`?name=${encodeURIComponent(name)}`, { method: 'DELETE' }),
  });

  /** Writes accepted AI changes. A change with content null deletes the file. */
  const applyChanges = async (changes, label) => {
    await flush();
    if (label) await api(`/projects/${project.id}/versions`, { method: 'POST', body: { label } });
    const next = [...filesRef.current];
    for (const { name, content } of changes) {
      const at = next.findIndex((f) => f.name.toLowerCase() === name.toLowerCase());
      if (content === null) {
        if (at >= 0) next.splice(at, 1);
      } else if (at >= 0) next[at] = { name: next[at].name, content };
      else next.push({ name, content });
    }
    await api(`/projects/${project.id}/files`, { method: 'PUT', body: { files: next, replace: true } });
    // The editor keeps one model per path, so refresh the ones that changed.
    for (const { name, content } of changes) {
      const model = monaco.editor.getModel(monaco.Uri.parse(modelPath(name)));
      if (model && !live && content !== null) model.setValue(content);
      if (model && !live && content === null) model.dispose();
    }
    reset(next);
    const changed = changes.find((c) => c.content !== null);
    if (changed) open(changed.name);
  };
  const restored = (next) => {
    monaco.editor.getModels().filter((m) => m.uri.path.startsWith(`/${project.id}/`)).forEach((m) => {
      const file = next.find((f) => `/${modelPath(f.name)}` === m.uri.path);
      if (file && !live) m.setValue(file.content);
    });
    reset(next);
  };

  const askAI = (request) => {
    setSide('ai');
    setView('side');
    // Give the panel a moment to open and read its history first.
    setTimeout(() => setAiRequest({ id: Date.now(), ...request }), 300);
  };
  const openAt = (name, line) => {
    if (!files.some((f) => f.name === name)) return;
    open(name);
    jump.current = line ? { name, line } : null;
    setTimeout(reveal, 150);
  };
  const reveal = () => {
    const target = jump.current;
    const editor = editorRef.current;
    if (!target || activeRef.current !== target.name || !editor?.getModel()) return;
    editor.revealLineInCenter(target.line);
    editor.setPosition({ lineNumber: target.line, column: 1 });
    editor.focus();
    jump.current = null;
  };
  const fixError = () => {
    const { error, file, excerpt } = problem;
    setProblem(null);
    if (file) open(file);
    const near = excerpt.map((l) => `${l.number}: ${l.text}`).join('\n');
    // Only the failing file and the page are needed.
    askAI({ action: 'edit', label: `Fix: ${error}`, names: file ? [file, 'index.html'] : undefined, question: `Fix this console error: ${error}${near ? `\nAround it:\n${near}` : ''}`.slice(0, 2500) });
  };
  const inspected = (picked) => {
    setElement(picked);
    setSide('inspect');
    if (narrow) setView('side');
  };

  const ready = !live || session;
  const code = (
    <div className="d-flex h-100 min-h-0 flex-column">
      <div className="d-flex overflow-x-auto border-bottom border-line bg-sunken" role="tablist" aria-label="Open files">
        {tabs.map((name) => (
          <div key={name} className={`d-flex flex-shrink-0 align-items-center border-end border-line ${name === active ? 'bg-surface' : ''}`}>
            <button type="button" role="tab" aria-selected={name === active} className="py-1-5 ps-3 pe-1 font-mono fs-xs" onClick={() => setActive(name)}>{name}</button>
            <button type="button" className="muted me-1 rounded-1 p-0-5 hover-bg-sunken" aria-label={`Close ${name}`} onClick={() => closeTab(name)}><X size={12} /></button>
          </div>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {current && ready ? (
          <Code
            file={current.name}
            path={modelPath(current.name)}
            {...(live ? { defaultValue: current.content } : { value: current.content, onChange: (value) => setContent(current.name, value ?? '') })}
            keepCurrentModel
            options={{ readOnly: live && status !== 'live' }}
            onMount={(editor) => {
              editorRef.current = editor;
              setMounted(editor);
              setTimeout(reveal, 50);
            }}
          />
        ) : <p className="muted p-6 text-center fs-sm">{ready ? 'This project has no files. Create one in the file list.' : STATUS[status]}</p>}
      </div>
    </div>
  );

  const applyMove = async (plan) => {
    await applyChanges(plan.changes, 'Before moving an element');
    setTimeout(() => openAt(plan.file, plan.line), 200);
  };
  const askAboutMove = (move, page) => askAI({
    action: 'edit',
    label: `Move <${move.tag}${move.id ? ` #${move.id}` : ''}> ${describeMove(move)}`,
    question: `Move the element <${move.tag}${move.id ? ` id="${move.id}"` : ''}${move.classes.length ? ` class="${move.classes.join(' ')}"` : ''}> in ${page} by ${describeMove(move)} so the page looks like that. It is probably created by JavaScript, so find the code that makes it.`,
  });
  const preview = <Preview files={files} activeFile={active} onFix={(error) => setProblem(investigate(error, filesRef.current))} onInspect={inspected} onPlanMove={(move, page) => planMove(filesRef.current, move, page)} onApplyMove={applyMove} onAskMove={askAboutMove} />;
  const tree = <FileTree files={files} active={active} onOpen={open} onCreate={createFile} onRename={renameFile} onDelete={deleteFile} />;
  const sidePanel = side && (
    <div className="d-flex h-100 min-h-0 flex-column bg-surface">
      {/* Kept while other panels show, so pending suggestions are not lost. */}
      {(side === 'ai' || aiUsed) && <div className={side === 'ai' ? 'h-100 min-h-0' : 'd-none'}><AIPanel projectId={project.id} editor={bridge} onApply={applyChanges} request={aiRequest} onHandled={() => setAiRequest(null)} /></div>}
      {side === 'inspect' && <InspectPanel element={element} files={files} onOpen={openAt} onAskAI={askAI} />}
      {side === 'versions' && <VersionsPanel projectId={project.id} files={files} flush={flush} onRestored={restored} />}
      {side === 'health' && <HealthPanel projectId={project.id} projectName={project.name} flush={flush} onOpen={openAt} onAskAI={askAI} />}
    </div>
  );

  const toolbarToggle = (label, on, onClick) => (
    <button type="button" className={`btn btn-sm ${on ? 'btn-on' : ''}`} aria-pressed={on} onClick={onClick}>{label}</button>
  );
  const toggleSide = (name) => {
    setSide((s) => (s === name ? null : name));
    setView(side === name ? 'code' : 'side');
  };

  return (
    <div className="d-flex h-dvh flex-column overflow-hidden bg-surface">
      <header className="d-flex flex-wrap align-items-center gap-1-5 border-bottom border-line px-2 py-1-5">
        <Link to="/workspace" className="btn btn-icon" aria-label="Back to projects"><ArrowLeft size={17} /></Link>
        <h1 className="max-w-48 text-truncate fs-sm">{project.name}</h1>
        <span className={`fs-xs ${status === 'error' || status === 'offline' ? 'text-bad' : 'muted'}`} role="status">{STATUS[status]}</span>
        {session && <RemoteCursors awareness={session.awareness} />}
        <div className="ms-auto d-flex flex-wrap align-items-center gap-1">
          {!narrow && toolbarToggle('Files', show.files, () => setShow((s) => ({ ...s, files: !s.files })))}
          {!narrow && toolbarToggle('Preview', show.preview, () => setShow((s) => ({ ...s, preview: !s.preview })))}
          {!narrow && LAYOUTS.map(([id, label, Icon]) => (
            <button key={id} type="button" className={`btn btn-icon ${layout === id ? 'btn-on' : ''}`} aria-label={label} title={label} onClick={() => setLayout(id)}><Icon size={15} /></button>
          ))}
          <button type="button" className="btn btn-sm" title="Format file (Ctrl+Shift+S)" onClick={format}><WandSparkles size={14} /> Format</button>
          <select className="input input-sm" aria-label="Editor font size" value={prefs.fontSize} onChange={(e) => setPrefs({ fontSize: Number(e.target.value) })}>
            {[12, 13, 14, 16, 18, 20, 24].map((n) => <option key={n} value={n}>{n}px</option>)}
          </select>
          {toolbarToggle('Wrap', prefs.wordWrap, () => setPrefs({ wordWrap: !prefs.wordWrap }))}
          {toolbarToggle('Minimap', prefs.minimap, () => setPrefs({ minimap: !prefs.minimap }))}
          {toolbarToggle('AI', side === 'ai', () => toggleSide('ai'))}
          {toolbarToggle('Versions', side === 'versions', () => toggleSide('versions'))}
          {toolbarToggle('Review', side === 'health', () => toggleSide('health'))}
          <button type="button" className="btn btn-icon" aria-label="Download as ZIP" title="Download as ZIP" onClick={() => downloadZip(project.name, filesRef.current).catch(fail)}><Download size={16} /></button>
          {project.isOwner && <button type="button" className="btn btn-primary btn-sm" onClick={() => flush().then(() => setSharing(true))}><Share2 size={14} /> Share</button>}
          <ThemeButton />
        </div>
      </header>

      {narrow ? (
        <>
          <div className="d-flex gap-1 border-bottom border-line p-1" role="tablist" aria-label="Panels">
            {[['files', 'Files'], ['code', 'Code'], ['preview', 'Preview'], ...(side ? [['side', { ai: 'AI', versions: 'Versions', health: 'Review', inspect: 'Element' }[side]]] : [])].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={view === id} className={`btn btn-sm flex-1 ${view === id ? 'btn-on' : ''}`} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            <div className={view === 'code' ? 'h-100' : 'd-none'}>{code}</div>
            {view === 'files' && tree}
            {view === 'preview' && preview}
            {side && <div className={view === 'side' ? 'h-100' : 'd-none'}>{sidePanel}</div>}
          </div>
        </>
      ) : (
        <Group orientation="horizontal" className="min-h-0 flex-1">
          {show.files && (
            <>
              <Panel id="files" defaultSize="15" minSize="140px" maxSize="35">{tree}</Panel>
              <Separator className="separator-x" />
            </>
          )}
          <Panel id="work" minSize="30">
            <Group key={layout} orientation={layout === 'split' ? 'horizontal' : 'vertical'}>
              <Panel id="code" minSize="20">{code}</Panel>
              {show.preview && (
                <>
                  <Separator className={layout === 'split' ? 'separator-x' : 'separator-y'} />
                  <Panel id="preview" defaultSize="45" minSize="20">{preview}</Panel>
                </>
              )}
            </Group>
          </Panel>
          {side && (
            <>
              <Separator className="separator-x" />
              <Panel id="side" defaultSize="26" minSize="260px" maxSize="50">{sidePanel}</Panel>
            </>
          )}
        </Group>
      )}

      {sharing && (
        <ShareDialog
          project={project}
          onClose={() => setSharing(false)}
          onChange={(patch) => patchProject({ ...patch, shared: Boolean(patch.editToken ?? project.editToken) })}
        />
      )}
      {problem && <ErrorDetective report={problem} onClose={() => setProblem(null)} onOpen={(name, line) => { setProblem(null); openAt(name, line); }} onFix={fixError} />}
      <Ask ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [generation, setGeneration] = useState(0);
  // Kept here so the dialog stays open when sharing switches the editor to live mode.
  const [sharing, setSharing] = useState(false);
  const load = useLoad(() => api(`/projects/${id}`), [id, generation]);

  const reload = useCallback(() => setGeneration((g) => g + 1), []);
  const patchProject = (patch) => {
    const project = { ...load.data.project, ...patch };
    // Switching between private and live editing needs fresh files from the server.
    if (project.shared !== load.data.project.shared) reload();
    else load.setData({ project });
  };

  if (!load.data && !sharing) {
    return (
      <div className="page">
        <Status load={load} />
        {load.error && <p className="text-center"><button type="button" className="btn" onClick={() => navigate('/workspace')}>Back to projects</button></p>}
      </div>
    );
  }
  // While the files reload after sharing changes, keep the dialog on screen.
  if (!load.data) return <p className="muted py-16 text-center">Loading…</p>;
  const { project } = load.data;
  return <Workbench key={`${project.id}-${project.shared}-${generation}`} project={project} patchProject={patchProject} reload={reload} sharing={sharing} setSharing={setSharing} />;
}
