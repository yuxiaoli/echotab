import type { FuseResultMatch } from "fuse.js";
import type { ReactNode } from "react";

type Props = {
  text: string;
  field: "title" | "url";
  matches?: readonly FuseResultMatch[];
};

export function SearchHit({ text, field, matches }: Props) {
  const spans = matches?.find((match) => match.key === field && match.value === text)?.indices;
  if (!spans?.length) return text;
  const parts: ReactNode[] = [];
  let from = 0;
  for (const [start, end] of [...spans].sort(([a], [b]) => a - b)) {
    if (end < from) continue;
    if (start > from) parts.push(text.slice(from, start));
    parts.push(
      <mark className="search-hit" key={end}>
        {text.slice(Math.max(from, start), end + 1)}
      </mark>,
    );
    from = end + 1;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  );
}
