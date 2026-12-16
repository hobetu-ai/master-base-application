import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { today } from "@/lib/format";

async function Today() {
  await connection();
  return <small className="date">{today()}</small>;
}

/** "Inicio" header. Navigation lives in the sidebar only, so there are no tabs here. */
export function HomeFrame({ children }: { children: ReactNode }) {
  return (
    <section className="home">
      <div className="row between top">
        <h1>Inicio</h1>
        <Suspense fallback={<small className="date" />}>
          <Today />
        </Suspense>
      </div>
      {children}
    </section>
  );
}
