import Link from "next/link";
import { Suspense } from "react";
import { TenderStatus } from "@/components/apps/status";
import { DataTable } from "@/components/client/data-table";
import { UploadButton } from "@/components/client/forms";
import { TableSkeleton } from "@/components/skeletons";
import { Bar, Pill } from "@/components/ui";
import { getTenders } from "@/lib/data";
import { eurRound, shortDay } from "@/lib/format";

export default function Page() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Tenders />
    </Suspense>
  );
}

async function Tenders() {
  const tenders = await getTenders();
  return (
    <>
      <Bar title="Licitaciones">
        <UploadButton
          app="oportunidades"
          label="Buscar anuncios"
          hint="Obe revisa cada mañana las plataformas de contratación pública. Puedes lanzar una búsqueda manual."
        />
      </Bar>
      <DataTable
        placeholder="Buscar expediente o entidad"
        filters={["Todas", "Activas", "Ruido"]}
        columns={["Detectada", "Expediente", "Título", "Entidad", "Importe", "Plazo", "Pliego", "Estado"]}
        rows={tenders.map((t) => ({
          key: t.id,
          href: `/apps/oportunidades/${t.code}`,
          text: `EXP-${t.code} ${t.title} ${t.entity}`,
          group: t.status === "ruido" || t.status === "descartada" ? 2 : 1,
          cells: [
            shortDay(t.detectedOn),
            <Link key="c" href={`/apps/oportunidades/${t.code}`} className="link">
              EXP-{t.code}
            </Link>,
            t.title,
            t.entity,
            eurRound(t.amount),
            shortDay(t.deadline),
            <Pill key="p">{t.documentStatus}</Pill>,
            <TenderStatus key="s" status={t.status} />,
          ],
        }))}
      />
    </>
  );
}
