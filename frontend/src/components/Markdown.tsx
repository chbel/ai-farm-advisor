import type { ReactNode } from "react";

// A deliberately small Markdown renderer for assistant answers: paragraphs,
// bullet/numbered lists, headings, **bold**, *italic* and citation tags like
// [S1] or [WEATHER]. It builds React elements only (no innerHTML), so model
// output can never inject markup or scripts.

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[(?:S\d+|FARM|WEATHER|IRRIGATION|DISEASE)\])/g;

function inline(text: string, onCite?: (tag: string) => void): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("[") && part.endsWith("]")) {
      const tag = part.slice(1, -1);
      return tag.startsWith("S") ? (
        <button key={i} type="button" className="cite" onClick={() => onCite?.(tag)}>{tag}</button>
      ) : (
        <span key={i} className="cite cite-data">{tag}</span>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export function Markdown({ text, onCite }: { text: string; onCite?: (tag: string) => void }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item, onCite)}</li>);
    blocks.push(list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
    list = null;
  };

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flush();
    if (!line) continue;
    const heading = line.match(/^#{1,4}\s+(.*)$/);
    blocks.push(heading ? <h4 key={blocks.length}>{inline(heading[1], onCite)}</h4> : <p key={blocks.length}>{inline(line, onCite)}</p>);
  }
  flush();
  return <div className="markdown">{blocks}</div>;
}
