import { FilePlus, FileText, Pencil, Trash2 } from 'lucide-react';

export default function FileTree({ files, active, onOpen, onCreate, onRename, onDelete }) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <nav className="flex h-full min-h-0 flex-col" aria-label="Project files">
      <div className="flex items-center justify-between border-b border-line px-2 py-1">
        <span className="muted text-xs font-medium">Files</span>
        <button type="button" className="btn btn-icon" aria-label="New file" title="New file" onClick={onCreate}><FilePlus size={15} /></button>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto py-1">
        {sorted.map((file) => (
          <li key={file.name} className={`group flex items-center pr-1 ${file.name === active ? 'bg-accent-soft' : 'hover:bg-sunken'}`}>
            <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pl-2 text-left font-mono text-xs" aria-current={file.name === active} onClick={() => onOpen(file.name)}>
              <FileText size={13} className="muted shrink-0" />
              <span className="truncate">{file.name}</span>
            </button>
            <button type="button" className="btn btn-icon opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100" aria-label={`Rename ${file.name}`} onClick={() => onRename(file.name)}><Pencil size={13} /></button>
            <button type="button" className="btn btn-icon opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100" aria-label={`Delete ${file.name}`} onClick={() => onDelete(file.name)}><Trash2 size={13} /></button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
