import { useState } from 'react';
import { elementContext, locateElement, locateRule } from '../lib/locate.js';

const QUESTIONS = [
  ['chat', 'Why is this element positioned here?'],
  ['chat', 'Which CSS property controls its color?'],
  ['edit', 'Make this element taller.'],
  ['edit', 'Make this element responsive.'],
];

/** "Explain my website": what a clicked element is made of, and questions about it. */
export default function InspectPanel({ element, files, onOpen, onAskAI }) {
  const [text, setText] = useState('');
  if (!element) return <p className="muted p-3 fs-sm">Click any element in the preview to see its HTML, CSS and scripts.</p>;

  const where = locateElement(element, files, element.page);
  const context = elementContext(element, where);
  // Only the files that define this element are sent with an edit.
  const involved = [where?.file, ...element.rules.map((r) => r.file), ...(element.handlers.length ? files.filter((f) => f.name.endsWith('.js')).map((f) => f.name) : [])];
  const ask = (action, question) => onAskAI(action === 'edit'
    ? { action, label: question, names: involved, question: `${question}\n\n${context}` }
    : { action: 'chat', label: question, code: context, question });

  return (
    <div className="h-100 space-y-3 overflow-y-auto overflow-x-hidden p-3 fs-sm">
      <div>
        <p className="break-all font-mono fw-semibold">&lt;{element.tag}{element.id ? ` #${element.id}` : ''}{element.classes.map((c) => ` .${c}`).join('')}&gt;</p>
        {where
          ? <button type="button" className="font-mono fs-xs text-accent text-decoration-underline" onClick={() => onOpen(where.file, where.line)}>{where.file} line {where.line}</button>
          : <p className="muted fs-xs">Created by a script, so it is not in the HTML.</p>}
      </div>

      <section>
        <h3 className="mb-1 fs-sm">CSS rules</h3>
        {element.rules.length === 0 && <p className="muted fs-xs">No rule of yours applies; the browser defaults do.</p>}
        {element.rules.map((rule, i) => {
          const line = locateRule(rule, files);
          return (
            <div key={i} className="card mb-1 p-2">
              <button type="button" className="font-mono fs-xs text-accent text-decoration-underline" onClick={() => onOpen(rule.file, line)}>{rule.file}{line ? ` line ${line}` : ''}</button>
              <p className="break-words font-mono fs-xs">{rule.media && `@media ${rule.media} `}{rule.selector} {'{'} {rule.style} {'}'}</p>
            </div>
          );
        })}
      </section>

      <section>
        <h3 className="mb-1 fs-sm">JavaScript events</h3>
        {element.handlers.length === 0 && <p className="muted fs-xs">No event handlers found.</p>}
        {element.handlers.map((h, i) => <p key={i} className="card mb-1 break-words p-2 font-mono fs-xs"><b>{h.type}</b> on {h.on}: {h.code}</p>)}
      </section>

      <dl className="d-grid grid-cols--auto_1fr gap-x-3 font-mono fs-xs">
        {Object.entries(element.computed).map(([k, v]) => [<dt key={k} className="muted">{k}</dt>, <dd key={`${k}v`} className="break-all">{v}</dd>])}
      </dl>

      <section className="space-y-1">
        <h3 className="fs-sm">Ask about it</h3>
        <div className="d-flex flex-wrap gap-1">
          {QUESTIONS.map(([action, question]) => <button key={question} type="button" className="btn btn-sm h-auto whitespace-normal text-start" onClick={() => ask(action, question)}>{question}</button>)}
        </div>
        <form className="d-flex gap-1" onSubmit={(e) => { e.preventDefault(); if (text.trim()) ask(/^(why|what|which|how|is|does)\b/i.test(text.trim()) ? 'chat' : 'edit', text.trim()); }}>
          <input className="input input-sm min-w-0" aria-label="Question about this element" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="How can I centre this?" />
          <button className="btn btn-sm">Ask</button>
        </form>
      </section>
    </div>
  );
}
