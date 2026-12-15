import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { today } from "@/lib/format";
import { ModalTrigger } from "../client/modal";
import { CircleHelp } from "../icons";

async function Today() {
  await connection();
  return <small className="date">{today()}</small>;
}

/** "Inicio" header. Navigation lives in the sidebar only, so there are no tabs here. */
export function HomeFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <section className="home">
        <div className="row between top">
          <h1>Inicio</h1>
          <Suspense fallback={<small className="date" />}>
            <Today />
          </Suspense>
        </div>
        {children}
      </section>
      <ModalTrigger className="help" ariaLabel="Cómo recorrer la demo" title="Explora obe" label={<CircleHelp size={22} />}>
        <p>
          Abre Obe · Pedidos en «Necesitan tu decisión» y elige una dirección para el pedido 4582: Obe lo confirma en la
          conversación y el pedido pasa a «Preparado». Para el proceso completo, ve a Pedidos → Inicio y abre el chat
          con la burbuja de arriba a la derecha.
        </p>
        <small>Todo es ficticio. Los cambios se guardan en la base de datos de la demo; puedes restablecerla desde Cuenta.</small>
      </ModalTrigger>
    </>
  );
}
