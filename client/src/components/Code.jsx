import { useState } from 'react';
import Editor, { DiffEditor } from '@monaco-editor/react';
import '../lib/monaco.js';
import { useApp } from '../app-context.jsx';
import { languageOf } from '../lib/files.js';

function useEditorOptions(extra) {
  const { theme, prefs } = useApp();
  return {
    theme: theme === 'dark' ? 'vs-dark' : 'light',
    options: {
      fontSize: prefs.fontSize,
      fontFamily: "'IBM Plex Mono', monospace",
      minimap: { enabled: prefs.minimap },
      wordWrap: prefs.wordWrap ? 'on' : 'off',
      tabSize: prefs.tabSize,
      automaticLayout: true,
      scrollBeyondLastLine: false,
      fixedOverflowWidgets: true,
      ...extra,
    },
  };
}

export default function Code({ file = 'script.js', options, ...rest }) {
  const base = useEditorOptions(options);
  return <Editor language={languageOf(file)} theme={base.theme} options={base.options} loading="Loading editor…" {...rest} />;
}

export function Diff({ file, before, after }) {
  const base = useEditorOptions({ readOnly: true, renderSideBySide: true });
  // A fresh pair of models each time, so one comparison never shows another's text.
  const [id] = useState(() => Math.random().toString(36).slice(2));
  return (
    <DiffEditor
      height="55vh"
      language={languageOf(file)}
      original={before}
      modified={after}
      theme={base.theme}
      options={base.options}
      originalModelPath={`diff/${id}/before/${file}`}
      modifiedModelPath={`diff/${id}/after/${file}`}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
    />
  );
}
