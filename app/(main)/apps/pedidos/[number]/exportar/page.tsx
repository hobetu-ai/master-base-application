import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHead } from "@/components/apps/page-head";
import { ExportButton } from "@/components/client/export-button";
import { Download } from "@/components/icons";
import { DocSkeleton } from "@/components/skeletons";
import { ActionBar } from "@/components/ui";
import { ORDER_STEPS } from "@/lib/app-nav";
import { getOrder } from "@/lib/data";
import { orderTxt } from "@/lib/order-txt";

export async function generateMetadata({ params }: PageProps<"/apps/pedidos/[number]/exportar">) {
  return { title: `Exportar pedido ${(await params).number}` };
}

/**
 * Step 3 of 3: the output file, built from what was confirmed in the review. Atrás goes back to the
 * review to change it; Descargar TXT downloads it and closes the loop back to Inicio.
 */
export default function Page(props: PageProps<"/apps/pedidos/[number]/exportar">) {
  return (
    <Suspense fallback={<DocSkeleton />}>
      <Export params={props.params} />
    </Suspense>
  );
}

async function Export({ params }: { params: PageProps<"/apps/pedidos/[number]/exportar">["params"] }) {
  const { number } = await params;
  const order = await getOrder(Number(number));
  if (!order) notFound();
  const ready = order.status === "preparado";

  return (
    <>
      <PageHead app="Pedidos" steps={ORDER_STEPS} step={3} />
      <div className="txtfile">
        <div className="row between">
          <b>pedido-{order.number}.txt</b>
          <small>{order.customer.name}</small>
        </div>
        <pre>{orderTxt(order)}</pre>
      </div>
      <ActionBar
        back={`/apps/pedidos/${order.number}`}
        note={
          ready
            ? undefined
            : order.status === "cancelado"
              ? "Este pedido está cancelado."
              : "Obe tiene una pregunta pendiente sobre este pedido. Respóndela en la revisión."
        }
      >
        {ready ? (
          <ExportButton
            href={`/api/pedidos/${order.number}`}
            fileName={`pedido-${order.number}.txt`}
            label="Descargar TXT"
            done={`Pedido ${order.number} exportado`}
            next="/apps/pedidos"
          />
        ) : (
          <button className="purple big" disabled>
            <Download size={16} />
            Descargar TXT
          </button>
        )}
      </ActionBar>
    </>
  );
}
