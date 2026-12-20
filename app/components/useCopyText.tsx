"use client";

import { useEffect, useRef, useState } from "react";

export function useCopyText() {
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function clear() {
    window.clearTimeout(timer.current);
    setManual("");
    setCopied("");
  }

  async function copy(text: string, label = "copied") {
    clear();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      timer.current = window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setManual(text);
    }
  }

  const fallback = manual && (
    <div role="status" className="mx-auto my-4 max-w-xl rounded-xl border border-neutral-400 bg-white p-4 text-neutral-900">
      <label>
        Copy the selected text
        <textarea
          readOnly autoFocus rows={Math.min(12, manual.split("\n").length + 1)}
          onFocus={event => event.currentTarget.select()}
          value={manual} className="mt-2 block w-full rounded border border-neutral-400 bg-white p-2 text-sm text-neutral-900"
        />
      </label>
      <button type="button" className="mt-2 underline" onClick={clear}>Done</button>
    </div>
  );

  return { copied, copy, clear, fallback };
}
