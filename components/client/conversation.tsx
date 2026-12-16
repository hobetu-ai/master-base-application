"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, type ReactNode } from "react";
import type { MessageFile } from "@/db/schema";
import { sendMessage } from "@/lib/actions";
import type { OutputCard } from "@/lib/data";
import { AgentAvatar } from "../avatar";
import { ArrowRight, ArrowUp, FileText, Folder, LayoutGrid, Paperclip, Upload, X } from "../icons";
import { OutputFile } from "./output-file";
import { RoutineCard } from "./routine-card";
import { useFlash } from "./toast";

export type ChatMessage = {
  id: number;
  sessionId: number;
  author: string;
  kind: string;
  body: string;
  /** The bot that answered, in a conversation filed in several departments. */
  department?: string | null;
  linkLabel: string | null;
  linkHref: string | null;
  file?: MessageFile | null;
  card?: OutputCard | null;
  /** Something the page attaches under the message, e.g. the reply Obe drafted. */
  extra?: ReactNode;
  pending?: boolean;
};

type Link_ = { label: string; href: string; icon?: "grid" | "arrow" };

export function AgentMessage({
  avatar,
  name,
  children,
  links = [],
  card,
}: {
  avatar: number;
  name: string;
  children: ReactNode;
  links?: Link_[];
  /** A file the agent made, shown under its words. */
  card?: ReactNode;
}) {
  return (
    <div className="row msg">
      <AgentAvatar avatar={avatar} />
      <div className="grow">
        <b>{name}</b>
        <p>{children}</p>
        {card}
        {links.length > 0 && (
          <div className="links">
            {links.map((l) => (
              <Link key={l.href + l.label} href={l.href} className="link">
                {l.icon === "grid" && <LayoutGrid size={15} />}
                {l.label}
                {l.icon === "arrow" && <ArrowRight size={15} />}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** What the composer holds before sending: an image also gets a small preview to show in the thread. */
type Picked = MessageFile;

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.xml,.txt,.csv,.eml,.doc,.docx,.xls,.xlsx,image/*";

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

const kindOf = (f: MessageFile) =>
  f.name.includes(".") ? f.name.split(".").pop()!.toUpperCase() : f.type.startsWith("image/") ? "Imagen" : "Archivo";

/** A small JPEG of an image, so the thread can show it without uploading the original. */
async function preview(file: File) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 720 / bmp.width, 720 / bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return undefined; // a format the browser cannot draw (HEIC…): show it as a file
  }
}

/** A document in the thread: the image itself, or a file chip. */
function Attachment({ file }: { file: MessageFile }) {
  return file.thumb ? (
    // A data URL preview: next/image adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img className="shot" src={file.thumb} alt={file.name} />
  ) : (
    <div className="filechip">
      <span className="fileicon">
        <FileText size={18} />
      </span>
      <span className="grow">
        <b>{file.name}</b>
        <small>
          {kindOf(file)} · {size(file.size)}
        </small>
      </span>
    </div>
  );
}

/**
 * A conversation with Obe plus its composer. The user's message shows immediately (optimistic) while
 * Obe "types". Without `sessionId` the first message starts a conversation: in `app`'s folder (the
 * side panel of a mini-app) or wherever Obe files it; `goTo` then opens it, `onStart` hears about it.
 * Every message carries the screen it was written on, so Obe can act on the record shown there.
 *
 * A document can go with a message: from the clip, dropped anywhere on the conversation, or pasted
 * (a screenshot). Obe hands it to the department that reads it, and the file it makes (the order's
 * TXT) shows in the thread, editable in place.
 */
export function Conversation({
  sessionId,
  app,
  goTo = false,
  onStart,
  name,
  messages,
  before,
  after,
  placeholder,
  showInput = true,
  threadClass = "thread",
}: {
  sessionId: number | null;
  app?: string;
  goTo?: boolean;
  onStart?: (sessionId: number) => void;
  name: string;
  messages: ChatMessage[];
  before?: ReactNode;
  after?: ReactNode;
  placeholder: string;
  showInput?: boolean;
  threadClass?: string;
}) {
  // React re-runs this for every message still on its way, so the temporary id comes with the message.
  const [shown, addOptimistic] = useOptimistic(messages, (state, sent: { id: number; text: string; file: Picked | null }) => [
    ...state,
    {
      id: sent.id,
      sessionId: sessionId ?? 0,
      author: "user",
      kind: "text",
      body: sent.text,
      file: sent.file,
      linkLabel: null,
      linkHref: null,
      pending: true,
    },
  ]);
  const [file, setFile] = useState<Picked | null>(null);
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const sentCount = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const flash = useFlash();
  const sending = shown.find((m) => m.pending);
  const waiting = !!sending;
  // Replies sent before Obe filed the conversation came from Obe alone, not yet from the department.
  const filedAt = shown.findIndex((m) => m.kind === "route");
  // While a message is on its way the composer is already empty, document included.
  const attached = waiting ? null : file;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [shown.length]);

  // Next keeps visited screens alive (hidden): leave them without a half-dropped file.
  useEffect(
    () => () => {
      setOver(false);
      depth.current = 0;
    },
    [],
  );

  const pick = async (f: File) => {
    if (f.size > MAX_BYTES) return flash("El archivo pasa de 25 MB");
    const thumb = f.type.startsWith("image/") ? await preview(f) : undefined;
    setFile({ name: f.name || "captura.png", type: f.type, size: f.size, ...(thumb && { thumb }) });
  };

  return (
    <div
      className="convo"
      onDragEnter={(e) => {
        if (!showInput || !hasFiles(e.nativeEvent)) return;
        e.preventDefault();
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(e) => {
        if (showInput && hasFiles(e.nativeEvent)) e.preventDefault();
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setOver(false);
      }}
      onDrop={(e) => {
        if (!showInput) return;
        e.preventDefault();
        depth.current = 0;
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) pick(f);
      }}
    >
      <div className="scroll" ref={scroller}>
        <div className={threadClass}>
          {before}
          {shown.map((m, i) =>
            m.author === "user" ? (
              m.file ? (
                <div key={m.id} className={m.pending ? "sent pending" : "sent"}>
                  <Attachment file={m.file} />
                  {m.body && <div className="me">{m.body}</div>}
                </div>
              ) : (
                <div key={m.id} className={m.pending ? "me pending" : "me"}>
                  {m.body}
                </div>
              )
            ) : m.kind === "route" ? (
              <p key={m.id} className="routed">
                <Folder size={13} />
                Obe la ha archivado en {m.body}
              </p>
            ) : (
              <AgentMessage
                key={m.id}
                avatar={0}
                name={m.department ? `Obe · ${m.department}` : filedAt > i ? "Obe" : name}
                links={m.linkHref ? [{ label: m.linkLabel ?? "Abrir", href: m.linkHref, icon: "arrow" }] : []}
                card={
                  m.card?.type === "routine" ? (
                    <RoutineCard card={m.card} sessionId={m.sessionId} />
                  ) : m.card ? (
                    <OutputFile card={m.card} sessionId={m.sessionId} />
                  ) : (
                    (m.extra ?? null)
                  )
                }
              >
                {m.body}
              </AgentMessage>
            ),
          )}
          {waiting && (
            <div className="row msg">
              <AgentAvatar avatar={0} />
              <div className="grow">
                <b>{name}</b>
                <div className="typing" aria-label={`${name} está escribiendo`}>
                  <i />
                  <i />
                  <i />
                </div>
                {sending?.file && <small className="reading">Leyendo {sending.file.name}…</small>}
              </div>
            </div>
          )}
          {after}
        </div>
      </div>
      {showInput && (
        <form
          ref={form}
          className="entry"
          action={async (fd) => {
            const text = String(fd.get("message") ?? "").trim();
            const doc = file;
            if (!text && !doc) return;
            addOptimistic({ id: -++sentCount.current, text, file: doc });
            form.current?.reset();
            setFile(null);
            const res = await sendMessage({ sessionId, app, text, path: pathname, file: doc });
            if (!sessionId && res.sessionId) {
              if (goTo) router.push(`/obe/${res.sessionId}`);
              onStart?.(res.sessionId);
            }
          }}
        >
          {attached && (
            <div className="attached">
              {attached.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={attached.thumb} alt="" />
              ) : (
                <span className="fileicon">
                  <FileText size={18} />
                </span>
              )}
              <span className="grow">
                <b>{attached.name}</b>
                <small>
                  {kindOf(attached)} · {size(attached.size)}
                </small>
              </span>
              <button type="button" className="icon" aria-label="Quitar archivo" title="Quitar archivo" onClick={() => setFile(null)}>
                <X size={15} />
              </button>
            </div>
          )}
          <input
            name="message"
            aria-label="Mensaje"
            autoComplete="off"
            placeholder={attached ? "Añade un mensaje (opcional)…" : placeholder}
            onPaste={(e) => {
              const f = e.clipboardData.files?.[0];
              if (!f) return;
              e.preventDefault();
              pick(f);
            }}
          />
          <div className="row between">
            <button
              type="button"
              className="icon"
              aria-label="Adjuntar archivo"
              title="Adjuntar archivo"
              onClick={() => picker.current?.click()}
              disabled={waiting}
            >
              <Paperclip size={18} />
            </button>
            <button aria-label="Enviar" className="purple" disabled={waiting}>
              <ArrowUp />
            </button>
          </div>
          <input
            ref={picker}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) pick(f);
              e.target.value = "";
            }}
          />
        </form>
      )}
      {over && (
        <div className="dropover" aria-hidden>
          <Upload size={30} />
          <b>Suelta el archivo para Obe</b>
        </div>
      )}
    </div>
  );
}
