"use client";

import { confirmRoutine } from "@/lib/actions";
import type { RoutineCardData } from "@/lib/data";
import { AgentAvatar } from "../avatar";
import { AlarmClock } from "../icons";
import { ActionButton } from "./action-button";

/**
 * A Vigía bot's routine in the chat: when it runs, what it does and the bots it hands work to,
 * always in its current state (it is read from the database on every render). It is changed by
 * writing to Obe ("a las 8", "pausa"); a draft has one button, "Crear rutina".
 */
export function RoutineCard({ card, sessionId }: { card: RoutineCardData; sessionId: number }) {
  return (
    <div className={`outfile routine ${card.status}`}>
      <div className="row outhead">
        <AlarmClock size={15} />
        <b className="grow">{card.name}</b>
        <span className="state">{card.statusLabel}</span>
      </div>
      <dl>
        <dt>Cuándo</dt>
        <dd>{card.when}</dd>
        <dt>Qué hace</dt>
        <dd>{card.description}</dd>
        {card.wakes.length > 0 && (
          <>
            <dt>Pasa el trabajo a</dt>
            <dd className="bots">
              {card.wakes.map((w) => (
                <span key={w} className="bot">
                  <AgentAvatar avatar={0} size={16} />
                  {w}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
      {card.status === "borrador" && (
        <div className="row outfoot">
          <ActionButton className="purple" action={confirmRoutine.bind(null, card.id, sessionId)} flash="Rutina creada">
            Crear rutina
          </ActionButton>
        </div>
      )}
    </div>
  );
}
