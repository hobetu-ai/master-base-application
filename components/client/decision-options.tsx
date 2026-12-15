"use client";

import { useTransition } from "react";
import { resolveDecision } from "@/lib/actions";
import { useFlash } from "./toast";

/** The two answers to an agent's question. The first one is the agent's suggestion. */
export function DecisionOptions({ id, options }: { id: number; options: [string, string] }) {
  const [pending, start] = useTransition();
  const flash = useFlash();
  return (
    <div className="row wrap">
      {options.map((o, k) => (
        <button
          key={o}
          className={k ? "basic" : "purple"}
          disabled={pending}
          onClick={() =>
            start(async () => {
              await resolveDecision(id, o);
              flash(`Decisión guardada: ${o}`);
            })
          }
        >
          {o}
        </button>
      ))}
    </div>
  );
}
