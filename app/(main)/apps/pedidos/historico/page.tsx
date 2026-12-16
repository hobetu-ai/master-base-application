import Link from "next/link";
import { Suspense } from "react";
import { PageHead } from "@/components/apps/page-head";
import { OrderStatus } from "@/components/apps/status";
import { DataTable } from "@/components/client/data-table";
import { TableSkeleton } from "@/components/skeletons";
import { getOrders } from "@/lib/data";
import { dateTime, eur } from "@/lib/format";

export const metadata = { title: "Histórico de pedidos" };

/** Histórico: every order the app has processed. A row opens its review. */
export default function Page() {
  return (
    <>
      <PageHead app="Pedidos" title="Histórico" />
      <Suspense fallback={<TableSkeleton />}>
        <Orders />
      </Suspense>
    </>
  );
}

async function Orders() {
  const orders = await getOrders();
  return (
    <DataTable
      placeholder="Buscar pedido o cliente"
      filters={["Todos", "Por revisar", "Preparados"]}
      columns={["Pedido", "Cliente AS/400", "Fecha de carga", "Importe", "Estado"]}
      rows={orders.map((o) => ({
        key: o.id,
        href: `/apps/pedidos/${o.number}`,
        text: `${o.number} ${o.customer}`,
        group: o.status === "por_revisar" ? 1 : o.status === "preparado" ? 2 : 3, // cancelled: only under Todos
        cells: [
          <Link key="n" href={`/apps/pedidos/${o.number}`} className="link">
            #{o.number}
          </Link>,
          o.customer,
          dateTime(o.loadedAt),
          eur(o.total),
          <OrderStatus key="s" status={o.status} />,
        ],
      }))}
    />
  );
}
