import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const textOf = (node) => node.children?.map((c) => c.value ?? textOf(c)).join('') ?? '';

/** `actions(code)` renders buttons above each code block. */
export default function Markdown({ text, actions }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ node, children }) => (
            <div>
              {actions && <div className="mb-1 d-flex gap-1">{actions(textOf(node).replace(/\n$/, ''))}</div>}
              <pre>{children}</pre>
            </div>
          ),
          a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer" className="text-accent text-decoration-underline">{children}</a>,
          // Images in answers could be used to send data to another site.
          img: ({ alt }) => <span className="muted">[image: {alt}]</span>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
