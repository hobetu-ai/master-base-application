import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { getPending } from "@/lib/data";
import { today } from "@/lib/format";

async function Meta() {
  await connection();
  const n = (await getPending()).length;
  return (
    <small className="date">
      {n ? `${n} ${n === 1 ? "pendiente" : "pendientes"} · ` : ""}
      {today()}
    </small>
  );
}

/**
 * Inicio is the list of what needs your decision, and nothing else: the list is the page.
 * Navigation lives in the sidebar only, so there are no tabs here.
 */
export function HomeFrame({ children }: { children: ReactNode }) {
  return (
    <section className="home todo">
      <div className="row between top">
        <h1>Necesitan tu decisión</h1>
        <Suspense fallback={<small className="date" />}>
          <Meta />
        </Suspense>
      </div>
      {children}
    </section>
  );
}
