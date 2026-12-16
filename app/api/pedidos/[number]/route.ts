import { getOrder } from "@/lib/data";
import { orderTxt } from "@/lib/order-txt";

/** ERP import file for an order (demo format). */
export async function GET(_req: Request, ctx: RouteContext<"/api/pedidos/[number]">) {
  const { number } = await ctx.params;
  const order = await getOrder(Number(number));
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  if (order.status === "cancelado") return new Response("El pedido está cancelado", { status: 409 });
  if (order.status !== "preparado") return new Response("Resuelve la decisión antes de descargar", { status: 409 });

  return new Response(orderTxt(order), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": `attachment; filename="pedido-${order.number}.txt"`,
    },
  });
}
