import { RefObject } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "../types";

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}

interface Props {
  messages: Message[];
  containerRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
}

export function ChatTranscript({ messages, containerRef, onScroll }: Props) {
  return (
    <div className="transcript" ref={containerRef} onScroll={onScroll}>
      {messages.map((entry) => (
        <article key={entry.id} className={`bubble bubble-${entry.role}`}>
          <div className="bubble-role">{entry.role}</div>
          <MarkdownMessage content={entry.content} />
        </article>
      ))}
    </div>
  );
}
