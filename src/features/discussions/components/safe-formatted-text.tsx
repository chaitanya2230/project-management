import * as React from "react";
import { isSafeHttpUrl } from "@/features/discussions/utils";

/**
 * Renders limited inline formatting (**bold**, *italic*, `code`, @mentions, https:// links)
 * purely as React nodes — zero dangerouslySetInnerHTML, zero raw HTML injection.
 */
function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex =
    /(\*\*[^*\n]+\*\*|`[^`\n]+`|(?<!\w)\*[^*\n]+\*(?!\w)|https?:\/\/[^\s<>()]+|(?<=^|\s)@[a-zA-Z0-9_.-]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      parts.push(
        <strong key={key} className="font-semibold text-[var(--foreground)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      parts.push(
        <code
          key={key}
          className="rounded bg-[var(--surface-muted)] px-1 py-0.5 font-mono text-[0.85em] text-[var(--foreground)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      parts.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      if (isSafeHttpUrl(token)) {
        parts.push(
          <a
            key={key}
            href={token}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-[var(--primary)] underline underline-offset-2 hover:opacity-80"
          >
            {token}
          </a>,
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith("@")) {
      parts.push(
        <span
          key={key}
          className="rounded bg-[var(--primary-subtle)] px-1 py-0.5 text-[0.9em] font-medium text-[var(--primary)]"
        >
          {token}
        </span>,
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

export function SafeFormattedText({ text }: { text: string }) {
  const blocks = text.replaceAll("\r\n", "\n").split(/\n{2,}/);

  return (
    <div className="flex flex-col gap-2.5 text-sm leading-relaxed text-[var(--foreground)]">
      {blocks.map((block, blockIdx) => {
        const lines = block.split("\n");
        const isBulletList = lines.every((l) => /^\s*[-*]\s+/.test(l));
        const isQuote = lines.every((l) => /^\s*>\s?/.test(l));

        if (isBulletList) {
          return (
            <ul key={`b-${blockIdx}`} className="list-disc space-y-1 pl-5">
              {lines.map((line, lineIdx) => (
                <li key={`li-${blockIdx}-${lineIdx}`}>
                  {renderInline(line.replace(/^\s*[-*]\s+/, ""), `li-${blockIdx}-${lineIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (isQuote) {
          return (
            <blockquote
              key={`q-${blockIdx}`}
              className="border-l-2 border-[var(--primary)] bg-[var(--surface-muted)] px-3 py-2 text-[var(--muted-foreground)]"
            >
              {lines.map((line, lineIdx) => (
                <p key={`ql-${blockIdx}-${lineIdx}`}>
                  {renderInline(line.replace(/^\s*>\s?/, ""), `ql-${blockIdx}-${lineIdx}`)}
                </p>
              ))}
            </blockquote>
          );
        }

        return (
          <p key={`p-${blockIdx}`} className="break-words whitespace-pre-wrap">
            {lines.map((line, lineIdx) => (
              <React.Fragment key={`l-${blockIdx}-${lineIdx}`}>
                {lineIdx > 0 ? <br /> : null}
                {renderInline(line, `p-${blockIdx}-${lineIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
