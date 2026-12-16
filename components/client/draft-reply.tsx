"use client";

import { useState, useTransition } from "react";
import { resolveDecision, sendReply } from "@/lib/actions";
import { Mail, Send } from "../icons";
import { useFlash } from "./toast";

/**
 * The reply Obe drafted for an email it could not settle alone (an order or a request for an offer
 * with data missing). Edit it in place and send it; once sent it stays as it went out.
 */
export function DraftReply({
  id,
  to,
  subject,
  body,
  sent,
  skip,
}: {
  id: number;
  to: string;
  subject: string;
  body: string;
  /** The decision's resolution, once there is one. */
  sent: string | null;
  /** The other option, e.g. "No responder". */
  skip: string;
}) {
  const [text, setText] = useState(body);
  const [pending, start] = useTransition();
  const flash = useFlash();
  const done = sent !== null;

  return (
    <div className="outfile draft">
      <div className="row outhead">
        <Mail size={15} />
        <b>{to}</b>
        <small className="grow">{subject}</small>
      </div>
      <textarea
        aria-label={`Respuesta a ${to}`}
        value={done ? body : text}
        rows={Math.max(6, (done ? body : text).split("\n").length)}
        readOnly={done}
        disabled={pending}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row outfoot">
        {done ? (
          <small className="grow">{sent === skip ? "Sin enviar" : "Enviada"}</small>
        ) : (
          <>
            <button
              type="button"
              className="basic"
              disabled={pending}
              onClick={() => start(async () => void (await resolveDecision(id, skip)))}
            >
              {skip}
            </button>
            <button
              type="button"
              className="purple"
              disabled={pending || !text.trim()}
              onClick={() =>
                start(async () => {
                  await sendReply(id, text);
                  flash("Respuesta enviada");
                })
              }
            >
              <Send size={15} />
              {pending ? "Enviando…" : "Enviar respuesta"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
