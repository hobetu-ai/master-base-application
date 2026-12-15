import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DecisionPrompt } from "@/components/apps/decision-prompt";
import { PageHead } from "@/components/apps/page-head";
import { PromptForm } from "@/components/client/forms";
import { ModalTrigger } from "@/components/client/modal";
import { Viewer } from "@/components/client/viewer";
import { ArrowRight, Pencil } from "@/components/icons";
import { DocSkeleton } from "@/components/skeletons";
import { ActionBar, Box, Pref, Sheet } from "@/components/ui";
import { updateOrderDestination, updateOrderLine } from "@/lib/actions";
import { ORDER_STEPS } from "@/lib/app-nav";
import { getOrder } from "@/lib/data";
import { eur, longDay } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/apps/pedidos/[number]">) {
  return { title: `Pedido ${(await params).number}` };
}

/**
 * Step 2 of 3: check the structured data against the document and correct it. Coming back here from
 * the export step and editing changes what gets exported. Atrás / Confirmar datos sit at the bottom right.
 */
export default function Page(props: PageProps<"/apps/pedidos/[number]">) {
  return (
    <Suspense fallback={<DocSkeleton />}>
      <Review params={props.params} />
    </Suspense>
  );
}

async function Review({ params }: { params: PageProps<"/apps/pedidos/[number]">["params"] }) {
  const { number } = await params;
  const order = await getOrder(Number(number));
  if (!order) notFound();
  const open = !!order.decision && !order.decision.resolution;

  return (
    <>
      <PageHead app="Pedidos" steps={ORDER_STEPS} step={2} />
      <div className="two">
        <Viewer fileName={`Pedido_${order.number}.pdf`}>
          <div className="stamp">ORDEN DE COMPRA / {order.number}</div>
          <h2 style={{ margin: "15px 0" }}>{order.customer.name}</h2>
          <p>{longDay(order.loadedAt)}</p>
          <hr />
          <div className="row between">
            <span>Dirección de entrega</span>
            <b>{order.highlightAddress ? <mark>{order.documentAddress}</mark> : order.documentAddress}</b>
          </div>
          <br />
          <br />
          <table>
            <thead>
              <tr>
                <th>Referencia</th>
                <th>Concepto</th>
                <th>Ud.</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((l) => (
                <tr key={l.id}>
                  <td>{l.reference}</td>
                  <td>{l.highlight ? <mark>{l.concept}</mark> : l.concept}</td>
                  <td>{l.units}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <hr />
          <div className="row between">
            <b>Total</b>
            <h3>{eur(order.total)}</h3>
          </div>
          <footer>Documento de ejemplo / Página 1 de 1</footer>
        </Viewer>

        <div className="stack">
          <Box title="Cliente AS/400">
            <Pref title={order.customer.name} desc={`Código ${order.customer.code}`} />
            <Pref title="Destino" desc={order.deliveryAddress ?? "Pendiente de confirmar"}>
              {!open && (
                <ModalTrigger className="icon" ariaLabel="Corregir destino" title="Corregir destino" label={<Pencil size={15} />}>
                  <PromptForm
                    label="Dirección de entrega"
                    defaultValue={order.deliveryAddress ?? ""}
                    maxLength={80}
                    submit="Guardar cambios"
                    flash="Destino corregido"
                    action={updateOrderDestination.bind(null, order.id)}
                  />
                </ModalTrigger>
              )}
            </Pref>
          </Box>
          {order.decision && <DecisionPrompt decision={order.decision} thread={false} />}
          <h3>Líneas del pedido</h3>
          <Sheet
            columns={["Pos.", "Producto", "Unidad", "Designación", ""]}
            rows={order.lines.map((l) => [
              l.position,
              l.reference,
              `${l.units} ud.`,
              l.designation,
              <ModalTrigger
                key="e"
                className="icon"
                ariaLabel={`Corregir línea ${l.position}`}
                title={`Corregir línea ${l.position}`}
                label={<Pencil size={15} />}
              >
                <PromptForm
                  label="Designación"
                  defaultValue={l.designation}
                  maxLength={45}
                  submit="Guardar cambios"
                  flash="Línea corregida"
                  action={updateOrderLine.bind(null, l.id)}
                />
              </ModalTrigger>,
            ])}
          />
        </div>
      </div>
      <ActionBar back="/apps/pedidos" note={open ? "Responde a la pregunta de Obe para continuar." : undefined}>
        {open ? (
          <button className="purple big" disabled>
            Confirmar datos
            <ArrowRight size={16} />
          </button>
        ) : (
          <Link className="purple big" href={`/apps/pedidos/${order.number}/exportar`}>
            Confirmar datos
            <ArrowRight size={16} />
          </Link>
        )}
      </ActionBar>
    </>
  );
}
