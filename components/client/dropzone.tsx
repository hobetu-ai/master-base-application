"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { simulateUpload } from "@/lib/actions";
import { FileUp, Upload } from "../icons";
import { ActionBar } from "../ui";
import { useFlash } from "./toast";

/**
 * First step of a mini-app: a drop area that fills the screen, and the step's one call to action
 * (choose the file) at the bottom right.
 */
export function Dropzone({
  app,
  label,
  title,
  hint,
  reading,
}: {
  app: string;
  /** The call to action, e.g. "Subir pedido". */
  label: string;
  /** Inside the drop area, e.g. "Arrastra aquí el PDF del pedido". */
  title: string;
  hint: string;
  /** While the agent reads the file, e.g. "Extrayendo cliente, líneas e importes". */
  reading: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const flash = useFlash();

  // Next keeps visited screens alive (hidden), so clear the "reading" state when this one is left;
  // coming back to Inicio after an export then shows an empty drop area again.
  useEffect(
    () => () => {
      setBusy(null);
      setOver(false);
    },
    [],
  );

  const run = async (name: string) => {
    setBusy(name);
    const res = await simulateUpload(app, name);
    flash(res.message);
    if (res.href) router.push(res.href);
    else setBusy(null);
  };

  const choose = () => file.current?.click();

  return (
    <>
      {busy ? (
        <div className="drop big" aria-live="polite">
          <div className="typing">
            <i />
            <i />
            <i />
          </div>
          <b>Leyendo {busy}…</b>
          <small>{reading}</small>
        </div>
      ) : (
        <button
          className={over ? "drop big over" : "drop big"}
          onClick={choose}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const f = e.dataTransfer.files?.[0];
            if (f) run(f.name);
          }}
        >
          <Upload size={44} />
          <b>{title}</b>
          <small>{hint}</small>
        </button>
      )}
      <input
        ref={file}
        name="archivo"
        type="file"
        accept=".pdf,.png,.jpg,.xml"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) run(f.name);
        }}
      />
      <ActionBar>
        <button className="purple big" onClick={choose} disabled={!!busy}>
          <FileUp size={16} />
          {label}
        </button>
      </ActionBar>
    </>
  );
}
