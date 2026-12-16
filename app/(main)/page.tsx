import { connection } from "next/server";
import { Suspense } from "react";
import { AgentAvatar } from "@/components/avatar";
import { HomeFrame } from "@/components/home/home-frame";
import { ListSkeleton } from "@/components/skeletons";
import { Bar, Empty, LineLink } from "@/components/ui";
import { getPending } from "@/lib/data";
import { relative } from "@/lib/format";

export const metadata = { title: "Inicio" };

/**
 * Inicio is only what needs a person. Obe works overnight (emails read, orders and offers prepared);
 * whatever it cannot settle alone waits here, and each row opens the conversation where it asks,
 * with the work already done.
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
    <>
      <Bar title="Necesitan tu decisión">
        <small>
          {pending.length} {pending.length === 1 ? "pendiente" : "pendientes"}
        </small>
      </Bar>
      <div className="box">
        {pending.length ? (
          pending.map((d) => (
            <LineLink
              key={d.id}
              href={d.sessionId ? `/obe/${d.sessionId}` : d.recordHref}
              icon={<AgentAvatar avatar={0} size={39} />}
              title={d.title}
              sub={`Obe · ${d.app} · ${d.question}`}
              end={<time>{relative(d.createdAt)}</time>}
            />
          ))
        ) : (
          <Empty>Todo resuelto por ahora.</Empty>
        )}
      </div>
    </>
  );
}
