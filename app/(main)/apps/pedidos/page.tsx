import { PageHead } from "@/components/apps/page-head";
import { Dropzone } from "@/components/client/dropzone";
import { ORDER_STEPS } from "@/lib/app-nav";

/** Inicio, step 1 of 3: the only thing to do is upload an order. */
export default function Page() {
  return (
    <>
      <PageHead app="Pedidos" steps={ORDER_STEPS} step={1} />
      <Dropzone
        app="pedidos"
        label="Subir pedido"
        title="Arrastra aquí el PDF del pedido"
        hint="O haz clic aquí, o en «Subir pedido», para elegirlo."
        reading="Extrayendo cliente, líneas e importes"
      />
    </>
  );
}
