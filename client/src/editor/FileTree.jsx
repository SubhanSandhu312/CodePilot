import { FilePlus, FileText, Pencil, Trash2 } from 'lucide-react';

export default function FileTree({ files, active, onOpen, onCreate, onRename, onDelete }) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <nav className="d-flex h-100 min-h-0 flex-column" aria-label="Project files">
      <div className="d-flex align-items-center justify-content-between border-bottom border-line px-2 py-1">
        <span className="muted fs-xs fw-medium">Files</span>
        <button type="button" className="btn btn-icon" aria-label="New file" title="New file" onClick={onCreate}><FilePlus size={15} /></button>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto py-1">
        {sorted.map((file) => (
          <li key={file.name} className={`group d-flex align-items-center pe-1 ${file.name === active ? 'bg-accent-soft' : 'hover-bg-sunken'}`}>
            <button type="button" className="d-flex min-w-0 flex-1 align-items-center gap-1-5 py-1 ps-2 text-start font-mono fs-xs" aria-current={file.name === active} onClick={() => onOpen(file.name)}>
              <FileText size={13} className="muted flex-shrink-0" />
              <span className="text-truncate">{file.name}</span>
            </button>
            <button type="button" className="btn btn-icon opacity-0 focus-visible-opacity-100 group-hover-opacity-100 max-md-opacity-100" aria-label={`Rename ${file.name}`} onClick={() => onRename(file.name)}><Pencil size={13} /></button>
            <button type="button" className="btn btn-icon opacity-0 focus-visible-opacity-100 group-hover-opacity-100 max-md-opacity-100" aria-label={`Delete ${file.name}`} onClick={() => onDelete(file.name)}><Trash2 size={13} /></button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
