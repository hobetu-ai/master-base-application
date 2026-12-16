import { connection } from "next/server";
import { Suspense } from "react";
import { AgentAvatar } from "@/components/avatar";
import { HomeFrame } from "@/components/home/home-frame";
import { ListSkeleton } from "@/components/skeletons";
import { Empty, LineLink } from "@/components/ui";
import { getPending } from "@/lib/data";
import { relative } from "@/lib/format";

export const metadata = { title: "Inicio" };

/**
 * Inicio is only what needs a person. Obe works overnight (emails read, orders and offers prepared);
 * whatever it cannot settle alone waits here, and each row opens the conversation where it asks,
 * with the work already done. The bold line says what happened and what to do; under it, a pill per
 * bot working on it, all alike: process bots run the work; system bots own a system it goes through
 * (the mailbox it came from, the AS/400 or Synergy it is written to). Hovering a pill says which.
 */
export default function Page() {
  return (
    <HomeFrame>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Pending />
      </Suspense>
    </HomeFrame>
  );
}

async function Pending() {
  await connection();
  const pending = await getPending();

  return (
    <div className="todos">
      {pending.length ? (
        pending.map((d) => (
          <LineLink
            key={d.id}
            href={d.sessionId ? `/obe/${d.sessionId}` : d.recordHref}
            icon={<AgentAvatar avatar={0} size={42} />}
            title={d.question}
            sub={
              <span className="bots">
                {d.bots.map((b) => (
                  <span key={b.name} className={`bot ${b.kind}`} title={b.kind === "sistema" ? "Bot de sistema" : "Bot de proceso"}>
                    <AgentAvatar avatar={0} size={16} />
                    Obe · {b.name}
                  </span>
                ))}
              </span>
            }
            end={<time>{relative(d.createdAt)}</time>}
          />
        ))
      ) : (
        <Empty>Todo resuelto por ahora.</Empty>
      )}
    </div>
  );
}
