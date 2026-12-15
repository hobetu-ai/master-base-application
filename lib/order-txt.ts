import type { getOrder } from "./data";
import { dateTime } from "./format";

type Order = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/** The ERP import file for an order (demo format). Shown on the export step and served by /api/pedidos/<n>. */
export function orderTxt(order: Order) {
  return (
    [
      "DEMO / Sin validez para importar",
      `PEDIDO;${order.number}`,
      `CLIENTE;${order.customer.code};${order.customer.name}`,
      `FECHA;${dateTime(order.loadedAt)}`,
      `DESTINO;${order.deliveryAddress ?? ""}`,
      ...order.lines.map((l) => `LINEA;${l.position};${l.reference};${l.units};${l.designation}`),
      `TOTAL;${order.total}`,
    ].join("\n") + "\n"
  );
}
