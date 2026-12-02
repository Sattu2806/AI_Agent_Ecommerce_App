"use client";

import Link from "next/link";
import { Fragment } from "react";

/** Renders the small subset of markdown the assistant uses: links, **bold**, line breaks. */
export function ChatMarkdown({ text, onLinkClick }: { text: string; onLinkClick?: () => void }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {renderInline(line, onLinkClick)}
        </Fragment>
      ))}
    </>
  );
}

function renderInline(line: string, onLinkClick?: () => void) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    if (m[1]) {
      const href = m[2];
      const internal = href.startsWith("/");
      parts.push(
        internal ? (
          <Link key={i++} href={href} onClick={onLinkClick} className="font-medium underline underline-offset-2">
            {m[1]}
          </Link>
        ) : (
          <a key={i++} href={href} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
            {m[1]}
          </a>
        )
      );
    } else if (m[3]) {
      parts.push(<strong key={i++}>{m[3]}</strong>);
    }
    last = re.lastIndex;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}
