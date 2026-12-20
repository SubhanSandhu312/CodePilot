import { Link } from 'react-router-dom';
import { BookOpen, Download, GitBranch, HeartPulse, Sparkles, SquareCode, Trophy, Users, Wand2 } from 'lucide-react';
import { useApp } from '../app-context.jsx';

const FEATURES = [
  [SquareCode, 'A real editor in the browser', 'Monaco, the editor behind VS Code, with tabs, explorer, formatting and a sandboxed live preview with console.'],
  [Sparkles, 'A tutor that reads your code', 'Ask why something fails, explain selected lines, or turn a console error into a suggested fix.'],
  [GitBranch, 'Nothing gets lost', 'Autosave, named versions, compare and restore, plus real-time editing with a teammate.'],
];

const MORE = [
  [BookOpen, 'Learning centre', 'Short lessons in HTML, CSS, JavaScript, Bootstrap and React with runnable examples.'],
  [Trophy, 'Challenges', 'Practice tasks with automatic tests and AI hints.'],
  [Wand2, 'Website generator', 'Describe a page and get working files in your project.'],
  [HeartPulse, 'Health check', 'Plain advice on accessibility, missing files and script errors.'],
  [Users, 'Community', 'Publish projects and copy others to learn from them.'],
  [Download, 'Export', 'Download any project as a ZIP with a generated README.'],
];

const STACK = ['React', 'Node.js', 'Express', 'MongoDB', 'Socket.IO'];

function EditorMock() {
  const code = [
    ['<h1>', 'Hello, CodePilot', '</h1>'],
    ['<button', ' id="run"', '>Run</button>'],
    ['<script>', '', ''],
    ['  document.', 'getElementById', "('run')"],
    ['</script>', '', ''],
  ];
  return (
    <div className="frame mx-auto mt-12 max-w-4xl">
      <div className="mock text-start">
        <div className="d-flex align-items-center gap-1-5 border-bottom border-line bg-sunken px-4 py-2-5">
          <i className="size-2-5 rounded-pill bg---ff6b6b" /><i className="size-2-5 rounded-pill bg---ffd166" /><i className="size-2-5 rounded-pill bg---4ade80" />
          <span className="tag ms-3 border-0 bg-surface">index.html</span>
          <span className="tag border-0 bg-surface">style.css</span>
        </div>
        <div className="d-grid sm-grid-cols-2">
          <pre className="m-0 overflow-hidden p-5 font-mono text--13px leading-7" aria-hidden="true">
            {code.map((r, i) => (
              <div key={i}><span className="me-4 text-muted">{i + 1}</span><span className="text-accent">{r[0]}</span><span>{r[1]}</span><span className="text-accent">{r[2]}</span></div>
            ))}
          </pre>
          <div className="d-grid place-items-center gap-3 border-top border-line bg-bg p-6 sm-border-l sm-border-t-0" aria-hidden="true">
            <b className="fs-xl">Hello, CodePilot</b>
            <span className="btn btn-primary btn-sm">Run</span>
            <span className="glass rounded-4 px-3 py-2 fs-xs"><Sparkles size={13} className="me-1 d-inline text-accent" />Tutor: your button has no click handler yet.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useApp();
  const start = user ? '/dashboard' : '/register';
  return (
    <>
      <section className="hero-glow mx-auto max-w-6xl px-4 pb-16 pt-16 text-center md-pt-24">
        <span className="tag glass text-accent"><Sparkles size={12} className="me-1 d-inline" />AI tutor built in</span>
        <h1 className="mx-auto mt-5 max-w-3xl fs-4xl leading-tight sm:!text-6xl">Write web pages, run them, and <span className="grad-text">understand why they work.</span></h1>
        <p className="muted mx-auto mt-5 max-w-xl fs-lg">CodePilot is a code editor for students and beginners. Nothing to install, with an AI tutor beside your files.</p>
        <div className="mt-8 d-flex flex-wrap justify-content-center gap-3">
          <Link to={start} className="btn btn-primary">{user ? 'Open dashboard' : 'Start for free'}</Link>
          <Link to="/gallery" className="btn glass">See what people built</Link>
        </div>
        <EditorMock />
        <p className="muted mt-12 fs-sm">Built with</p>
        <div className="mt-3 d-flex flex-wrap justify-content-center gap-x-10 gap-y-2 fw-semibold text-muted">{STACK.map((s) => <span key={s}>{s}</span>)}</div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="mx-auto max-w-xl text-center fs-3xl">Learn at the <span className="grad-text">speed of thought</span></h2>
        <p className="muted mx-auto mt-2 max-w-lg text-center">Everything you need to go from first tag to finished project.</p>
        <div className="mt-10 d-grid gap-5 md-grid-cols-3">
          {FEATURES.map(([Icon, title, text]) => (
            <div key={title} className="card feature">
              <span className="ico"><Icon size={20} /></span>
              <h3 className="mt-4">{title}</h3>
              <p className="muted mt-1-5 fs-sm">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-center fs-2xl">Also included</h2>
        <div className="mt-8 d-grid gap-4 sm-grid-cols-2 lg-grid-cols-3">
          {MORE.map(([Icon, title, text]) => (
            <div key={title} className="card feature d-flex gap-3">
              <span className="ico flex-shrink-0"><Icon size={18} /></span>
              <div><h3>{title}</h3><p className="muted mt-1 fs-sm">{text}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="mx-auto max-w-4xl px-4 py-16">
        <div className="frame text-center">
          <div className="px-6 py-12 text-accent-text">
            <h2 className="fs-3xl text-white">Consider yourself limitless</h2>
            <p className="mx-auto mt-3 max-w-md text-white-85">CodePilot is free. One plan, everything included. Built by team Noob Squad for Web Technologies at the Institute of Space Technology.</p>
            <Link to={start} className="btn mt-6 border-0 bg-white text---4b2fd0">{user ? 'Open dashboard' : 'Create a free account'}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
