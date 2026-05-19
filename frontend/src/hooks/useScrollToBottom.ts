import { useRef } from "react";

export function useScrollToBottom() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shouldStickRef = useRef(true);

  function scrollToBottom() {
    const el = containerRef.current;
    if (!el || !shouldStickRef.current) return;
    el.scrollTop = el.scrollHeight;
  }

  function handleScroll() {
    const el = containerRef.current;
    if (!el) return;
    shouldStickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
  }

  function stickToBottom() {
    shouldStickRef.current = true;
  }

  return { containerRef, handleScroll, stickToBottom, scrollToBottom };
}
