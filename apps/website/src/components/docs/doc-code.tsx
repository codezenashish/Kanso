"use client";

import { isValidElement, useRef, useState, type ComponentProps } from "react";

export function DocCode({ children, ...props }: ComponentProps<"pre">) {
  const pre = useRef<HTMLPreElement>(null);
  const [status, setStatus] = useState("");
  const code = isValidElement<{ className?: string }>(children) ? children : null;
  const language = code?.props.className?.match(/\blanguage-([\w+-]+)/)?.[1] ?? "text";

  async function copy() {
    const element = pre.current;
    if (!element) return;
    try {
      await navigator.clipboard.writeText(element.textContent ?? "");
      setStatus("Copied");
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(element);
      selection?.removeAllRanges();
      selection?.addRange(range);
      setStatus("Text selected. Use your copy shortcut.");
    }
  }

  return (
    <div className="docs-code">
      <div className="flex items-center justify-between gap-4 border-b border-border px-3">
        <span className="site-label text-muted-foreground">{language}</span>
        <button type="button" onClick={() => void copy()} className="site-link min-h-10 cursor-pointer px-2 text-xs">
          Copy code
        </button>
      </div>
      <pre {...props} ref={pre} tabIndex={0} aria-label={`${language} code sample`}>{children}</pre>
      <p className="px-3 pb-2 text-xs text-muted-foreground empty:hidden" role="status">{status}</p>
    </div>
  );
}
