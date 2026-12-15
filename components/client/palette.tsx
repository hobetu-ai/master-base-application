"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { searchEverything, type SearchResult } from "@/lib/actions";
import { Modal } from "./modal";

/** "Buscar en todo" (⌘K): agents, apps, orders, tenders and settings. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const [, start] = useTransition();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("obe:search", show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("obe:search", show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const t = setTimeout(
      () =>
        start(async () => {
          setResults(await searchEverything(q));
          setActive(0);
        }),
      120,
    );
    return () => clearTimeout(t);
  }, [q, open]);

  const go = (r?: SearchResult) => {
    if (!r) return;
    setOpen(false);
    setQ("");
    router.push(r.href);
  };

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Buscar en todo">
      <input
        id="q"
        name="q"
        ref={input}
        value={q}
        autoComplete="off"
        placeholder="Busca un agente, una app o un registro"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(results[active]);
          }
        }}
      />
      <div className="palette">
        {results.length ? (
          results.map((r, i) => (
            <button
              key={r.href}
              className={`line ${i === active ? "active" : ""}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r)}
            >
              <span className="grow">{r.label}</span>
              <span className="kind">{r.kind}</span>
            </button>
          ))
        ) : (
          <p className="muted">Sin resultados</p>
        )}
      </div>
    </Modal>
  );
}
