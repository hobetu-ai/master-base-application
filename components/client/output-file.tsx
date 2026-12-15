"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveOutput } from "@/lib/actions";
import type { OutputCard } from "@/lib/data";
import { ArrowUpRight, Download, FileText } from "../icons";
import { useFlash } from "./toast";

/**
 * The file a department made in the chat (an order's TXT). It is the file itself, editable in place:
 * once it changes, "Guardar cambios" replaces the download until the change is applied to the record
 * (or discarded). The text always comes from the database, so it matches what the download gives.
 */
export function OutputFile({ card, sessionId }: { card: OutputCard; sessionId: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const flash = useFlash();
  const text = card.text.replace(/\n+$/, "");
  const value = draft ?? text;
  const dirty = draft !== null && draft !== text;
  const rows = value.split("\n").length;

  const save = () =>
    start(async () => {
      await saveOutput({ sessionId, app: card.app, record: card.record, text: value });
      setDraft(null);
    });

  return (
    <div className={dirty ? "outfile dirty" : "outfile"}>
      <div className="row outhead">
        <FileText size={15} />
        <b>{card.fileName}</b>
        <small className="grow">{card.title}</small>
        <Link href={card.open} className="icon" aria-label={`Abrir en ${card.appName}`} title={`Abrir en ${card.appName}`}>
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <textarea
        aria-label={card.fileName}
        value={value}
        rows={Math.max(rows, 3)}
        spellCheck={false}
        wrap="off"
        disabled={saving}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && dirty) {
            e.preventDefault();
            setDraft(null);
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && dirty) {
            e.preventDefault();
            save();
          }
        }}
      />
      <div className="row outfoot">
        {card.note && !dirty && <small className="grow">{card.note}</small>}
        {dirty ? (
          <>
            <button type="button" className="basic" onClick={() => setDraft(null)} disabled={saving}>
              Descartar
            </button>
            <button type="button" className="purple" onClick={save} disabled={saving}>
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          </>
        ) : card.note ? (
          <button type="button" className="purple" disabled>
            <Download size={15} />
            {card.label}
          </button>
        ) : (
          <a className="purple" href={card.download} download={card.fileName} onClick={() => setTimeout(() => flash(`${card.fileName} descargado`), 300)}>
            <Download size={15} />
            {card.label}
          </a>
        )}
      </div>
    </div>
  );
}
