"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

const ToastCtx = createContext<(text?: string) => void>(() => {});

/** The mockup's "flash": a small dark toast at the bottom of the screen. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flash = useCallback((t = "Guardado") => {
    clearTimeout(timer.current);
    setText(t);
    setKey((k) => k + 1);
    timer.current = setTimeout(() => setText(null), 2200);
  }, []);

  return (
    <ToastCtx.Provider value={flash}>
      {children}
      {text && (
        <div key={key} className="flash" role="status">
          {text}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export const useFlash = () => useContext(ToastCtx);
