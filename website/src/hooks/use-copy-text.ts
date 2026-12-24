import { useEffect, useRef, useState } from "react";

export type CopyStatus = "idle" | "copied" | "failed";

/** Copies text and says how it went: "copied" for a moment, "failed" until the next try. */
export function useCopyText() {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const reset = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStatus("idle");
  };

  const copy = async (text: string) => {
    reset();
    if (!navigator.clipboard?.writeText) {
      setStatus("failed");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      timerRef.current = setTimeout(() => setStatus("idle"), 1600);
    } catch {
      setStatus("failed");
    }
  };

  return { status, copy, reset };
}
