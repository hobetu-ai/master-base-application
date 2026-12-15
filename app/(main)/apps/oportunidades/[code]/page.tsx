import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DecisionPrompt } from "@/components/apps/decision-prompt";
import { TenderStatus } from "@/components/apps/status";
import { DocSkeleton } from "@/components/skeletons";
import { Bar, Box, Fold, Metrics, Pref, Sheet } from "@/components/ui";
import { getTender } from "@/lib/data";
import { eurRound, shortDay } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/apps/oportunidades/[code]">) {
  return { title: `EXP-${(await params).code}` };
}

export default function Page(props: PageProps<"/apps/oportunidades/[code]">) {
  return (
    <Suspense fallback={<DocSkeleton />}>
      <Tender params={props.params} />
    </Suspense>
  );
}

async function Tender({ params }: { params: PageProps<"/apps/oportunidades/[code]">["params"] }) {
  const { code } = await params;
  const t = await getTender(Number(code));
  if (!t) notFound();

  return (
    <>
      <Bar title={t.title}>
        <TenderStatus status={t.status} />
      </Bar>
      <Metrics
        items={[
          ["Importe", eurRound(t.amount)],
          ["Fin del plazo", shortDay(t.deadline)],
          ["Pliego", t.documentStatus],
        ]}
      />
      <div className="two">
        <div className="stack">
          <Box title="Expediente">
            <Pref title={t.entity} desc={`EXP-${t.code}`} />
            <Pref title="Objeto" desc={t.title} />
            <Pref title="Procedimiento" desc={t.procedure} />
          </Box>
          <Box title="Documentos">
            <Fold title="Pliego técnico">
              <Pref title="Alcance" desc={t.scope} />
            </Fold>
            <Fold title="Pliego administrativo">
              <Pref title="Presentación" desc={t.submission} />
            </Fold>
          </Box>
        </div>
        <div className="stack">
          {t.decision && <DecisionPrompt decision={t.decision} />}
          <h3>Criterios de adjudicación</h3>
          <Sheet
            columns={["Criterio", "Peso", "Fuente"]}
            rows={[
              ["Precio", "60 %", "Pág. 12"],
              ["Memoria técnica", "40 %", "Pág. 13"],
            ]}
          />
        </div>
      </div>
    </>
  );
}
