const LANGUAGES = { html: 'html', css: 'css', js: 'javascript', json: 'json', md: 'markdown', svg: 'xml', txt: 'plaintext' };
export const languageOf = (name) => LANGUAGES[name.split('.').pop().toLowerCase()] ?? 'plaintext';

const PARSERS = { html: 'html', css: 'css', javascript: 'babel', json: 'json', markdown: 'markdown' };

export async function formatCode(name, content, tabWidth) {
  const parser = PARSERS[languageOf(name)];
  if (!parser) return content;
  const [prettier, ...plugins] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
    import('prettier/plugins/html'),
    import('prettier/plugins/postcss'),
    import('prettier/plugins/markdown'),
  ]);
  return prettier.format(content, { parser, plugins: plugins.map((p) => p.default ?? p), tabWidth, printWidth: 100, singleQuote: parser === 'babel' });
}

export async function downloadZip(projectName, files) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  files.forEach((f) => zip.file(f.name, f.content));
  const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${projectName.replace(/[^\w-]+/g, '-') || 'project'}.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
