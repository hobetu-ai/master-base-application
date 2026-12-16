import { Pill } from "../ui";

export function OrderStatus({ status }: { status: string }) {
  if (status === "por_revisar") return <Pill tone="warn">Por revisar</Pill>;
  if (status === "cancelado") return <Pill tone="off">Cancelado</Pill>;
  return <Pill>Preparado</Pill>;
}

export function TenderStatus({ status }: { status: string }) {
  if (status === "no_gestionada") return <Pill tone="warn">No gestionada</Pill>;
  if (status === "ruido") return <Pill tone="off">Ruido</Pill>;
  if (status === "descartada") return <Pill tone="off">Descartada</Pill>;
  return <Pill>Gestionada</Pill>;
}
