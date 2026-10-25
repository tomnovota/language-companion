// Renders the Markdown texts of the results (original, translation, tips, answers) as formatted
// content: headings, lists, bold text and tables (GitHub-flavored Markdown), like the source
// document looks. Raw HTML is not enabled, so unusual model output cannot inject markup.

import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  // A menu table is often wider than the phone frame: let it scroll sideways instead of squeezing.
  table: ({ children }) => (
    <div className="markdown-table-scroll">
      <table>{children}</table>
    </div>
  ),
  // Links open outside the app; the app itself has no router-based navigation.
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">{children}</a>
  )
};

export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className ? `markdown ${className}` : "markdown"}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{text}</ReactMarkdown>
    </div>
  );
}
