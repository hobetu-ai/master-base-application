import { Pill } from "../ui";

export const OrderStatus = ({ status }: { status: string }) =>
  status === "por_revisar" ? <Pill tone="warn">Por revisar</Pill> : <Pill>Preparado</Pill>;

export function TenderStatus({ status }: { status: string }) {
  if (status === "no_gestionada") return <Pill tone="warn">No gestionada</Pill>;
  if (status === "ruido") return <Pill tone="off">Ruido</Pill>;
  if (status === "descartada") return <Pill tone="off">Descartada</Pill>;
  return <Pill>Gestionada</Pill>;
}
