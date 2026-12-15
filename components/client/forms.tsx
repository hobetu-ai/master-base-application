"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { simulateUpload } from "@/lib/actions";
import { FileUp, RefreshCw, Upload } from "../icons";
import { Modal, useCloseModal } from "./modal";
import { useFlash } from "./toast";

/** One-field form inside a modal (new task, memory, variable, area, invite…). */
export function PromptForm({
  action,
  placeholder,
  submit,
  label,
  defaultValue,
  maxLength = 70,
  flash: message = "Guardado",
}: {
  action: (value: string) => Promise<unknown>;
  placeholder?: string;
  submit: string;
  label?: string;
  defaultValue?: string;
  maxLength?: number;
  flash?: string;
}) {
  const close = useCloseModal();
  const flash = useFlash();
  const [pending, start] = useTransition();
  const input = (
    <input name="value" required autoFocus maxLength={maxLength} placeholder={placeholder} defaultValue={defaultValue} />
  );
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("value") ?? "").trim();
        if (!v) return;
        start(async () => {
          await action(v);
          close();
          flash(message);
        });
      }}
    >
      {label ? (
        <label>
          {label}
          {input}
        </label>
      ) : (
        input
      )}
      <button className="purple" disabled={pending}>
        {submit}
      </button>
    </form>
  );
}

/** "Buscar anuncios" (Oportunidades): a simulated intake in a modal. Pedidos uses the inline <Dropzone>. */
export function UploadButton({ app, label, hint, sample }: { app: string; label: string; hint: string; sample?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const flash = useFlash();
  const isSearch = app === "oportunidades";

  const run = async (name: string) => {
    setBusy(name);
    const res = await simulateUpload(app, name);
    setBusy(null);
    setOpen(false);
    flash(res.message);
    if (res.href) router.push(res.href);
  };

  return (
    <>
      <button className="purple" onClick={() => setOpen(true)}>
        {isSearch ? <RefreshCw size={15} /> : <FileUp size={15} />}
        {label}
      </button>
      <Modal open={open} onClose={() => !busy && setOpen(false)} title={label}>
        <div className="miniinfo">{hint}</div>
        {busy ? (
          <div className="drop" aria-live="polite">
            <div className="typing">
              <i />
              <i />
              <i />
            </div>
            <b>{isSearch ? "Buscando en las plataformas de contratación…" : `Leyendo ${busy}…`}</b>
            <small>{isSearch ? "Consultando anuncios publicados desde las 07:30" : "Extrayendo cliente, líneas e importes"}</small>
          </div>
        ) : isSearch ? (
          <button className="purple" onClick={() => run("búsqueda")}>
            <RefreshCw size={15} />
            Buscar ahora
          </button>
        ) : (
          <>
            <button
              className="drop"
              onClick={() => file.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) run(f.name);
              }}
            >
              <Upload />
              <b>Arrastra un PDF o haz clic para elegirlo</b>
              <small>El archivo no sale de tu equipo: la demo solo usa su nombre.</small>
            </button>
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
          </>
        )}
        {!busy && sample}
      </Modal>
    </>
  );
}
