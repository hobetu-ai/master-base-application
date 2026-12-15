"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { AgentAvatar } from "../avatar";
import { Maximize2, MessageCircle, SquarePen, X } from "../icons";
import { Conversation, type ChatMessage } from "./conversation";

const WIDTH_KEY = "obe:panel:width";
const PANEL_MIN = 320;
const DESK_MIN = 360;

const Close = createContext<() => void>(() => {});

/**
 * Every mini-app screen with Obe beside it. The bubble (top right) opens the chat next to the screen
 * instead of leaving it; the divider can be dragged (or moved with the arrow keys) and the screen
 * reflows to the width that is left. The width is remembered.
 */
export function SidePanel({ badge, panel, children }: { badge: ReactNode; panel: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(0);
  const box = useRef<HTMLElement>(null);

  const clamp = (w: number) => {
    const total = box.current?.clientWidth ?? window.innerWidth;
    return Math.round(Math.min(Math.max(w, PANEL_MIN), Math.max(PANEL_MIN, total - DESK_MIN)));
  };
  const half = () => (box.current?.clientWidth ?? window.innerWidth) / 2;

  const show = () => {
    setWidth(clamp(Number(localStorage.getItem(WIDTH_KEY)) || half()));
    setOpen(true);
  };
  const save = (w: number) => localStorage.setItem(WIDTH_KEY, String(w));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setOpen(false);
    };
    const onResize = () => setWidth((w) => clamp(w));
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const drag = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const right = box.current!.getBoundingClientRect().right;
    const at = (x: number) => clamp(right - x);
    const move = (ev: globalThis.PointerEvent) => setWidth(at(ev.clientX));
    const up = (ev: globalThis.PointerEvent) => {
      save(at(ev.clientX));
      document.body.classList.remove("resizing");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    document.body.classList.add("resizing");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const nudge = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowLeft" ? 24 : e.key === "ArrowRight" ? -24 : 0;
    if (!step) return;
    e.preventDefault();
    const w = clamp(width + step);
    setWidth(w);
    save(w);
  };

  return (
    <section
      ref={box}
      className={open ? "workspace split" : "workspace"}
      style={open ? ({ "--panel": `${width}px` } as CSSProperties) : undefined}
    >
      <div className="desk">{children}</div>
      {open ? (
        <>
          <div
            className="resizer"
            role="separator"
            aria-orientation="vertical"
            aria-label="Ancho del chat"
            aria-valuenow={width}
            tabIndex={0}
            onPointerDown={drag}
            onKeyDown={nudge}
            onDoubleClick={() => {
              const w = clamp(half());
              setWidth(w);
              save(w);
            }}
          />
          <aside className="col sidepanel" aria-label="Obe">
            <Close.Provider value={() => setOpen(false)}>{panel}</Close.Provider>
          </aside>
        </>
      ) : (
        <button type="button" className="help bubble" onClick={show} aria-label="Hablar con Obe" title="Hablar con Obe">
          <MessageCircle size={22} />
          {badge}
        </button>
      )}
    </section>
  );
}

type PanelSession = { id: number; title: string; messages: ChatMessage[] };

/**
 * Obe inside a mini-app: the department's latest conversation. A new one starts in the same folder;
 * the maximise button opens it full size in Obe.
 */
export function PanelChat({ app, appName, session }: { app: string; appName: string; session: PanelSession | null }) {
  const [fresh, setFresh] = useState(false);
  const close = useContext(Close);
  const current = fresh ? null : session;
  return (
    <>
      <div className="head row">
        <AgentAvatar avatar={0} size={30} />
        <div className="grow">
          <b>Obe · {appName}</b>
          <small>{current?.title ?? "Nueva conversación"}</small>
        </div>
        <button type="button" className="icon" onClick={() => setFresh(true)} aria-label="Nueva conversación" title="Nueva conversación">
          <SquarePen size={16} />
        </button>
        {current && (
          <Link href={`/obe/${current.id}`} className="icon" aria-label="Abrir en Obe" title="Abrir en Obe">
            <Maximize2 size={16} />
          </Link>
        )}
        <button type="button" className="icon" onClick={close} aria-label="Cerrar chat" title="Cerrar chat">
          <X size={16} />
        </button>
      </div>
      <Conversation
        key={current?.id ?? "new"}
        sessionId={current?.id ?? null}
        app={app}
        name={`Obe · ${appName}`}
        messages={current?.messages ?? []}
        // The new conversation is now the department's latest: show it.
        onStart={() => setFresh(false)}
        placeholder="Pregunta o pide un cambio en esta pantalla…"
      />
    </>
  );
}
