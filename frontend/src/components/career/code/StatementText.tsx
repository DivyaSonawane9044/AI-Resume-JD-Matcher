import { Fragment, type ReactNode } from "react";

/**
 * Renders a problem statement's markdown-lite: paragraphs, "- " lists, `code`, **bold** and
 * ```fenced``` blocks. Builds React elements, never innerHTML.
 */
export function StatementText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] | null = null;
  let para: string[] = [];
  let fence: string[] | null = null;

  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(" "))}</p>);
    para = [];
  };
  const flushList = () => {
    if (list)
      blocks.push(
        <ul key={blocks.length} className="list-disc space-y-1 pl-5">
          {list.map((item, i) => (
            <li key={i}>{inline(item)}</li>
          ))}
        </ul>,
      );
    list = null;
  };

  for (const raw of text.split("\n")) {
    if (raw.trim().startsWith("```")) {
      if (fence) {
        blocks.push(
          <pre key={blocks.length} className="overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono text-xs text-fg sm:text-sm">
            {fence.join("\n")}
          </pre>,
        );
        fence = null;
      } else {
        flushPara();
        flushList();
        fence = [];
      }
      continue;
    }
    if (fence) {
      fence.push(raw);
      continue;
    }
    const line = raw.trim();
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      flushPara();
      (list ??= []).push(bullet[1]!);
    } else if (!line) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return <div className="space-y-3 text-sm leading-relaxed text-fg">{blocks}</div>;
}

function inline(s: string): ReactNode {
  return s.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1)
      return (
        <code key={i} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.85em] text-fg">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}
