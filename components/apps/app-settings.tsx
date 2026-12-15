import Link from "next/link";
import { getApp } from "@/lib/data";
import { ModalTrigger, CloseButton } from "../client/modal";
import { Box, Hint, Pref } from "../ui";
import { PageHead } from "./page-head";

const MASTER: Record<string, { title: string; rows: [string, string][] }> = {
  pedidos: {
    title: "Datos maestros",
    rows: [
      ["Clientes AS/400", "clientes.xlsx"],
      ["Productos", "productos.xlsx"],
      ["Direcciones de entrega", "destinos.xlsx"],
    ],
  },
  oportunidades: {
    title: "Perfil de empresa",
    rows: [
      ["Actividad", "Material industrial"],
      ["Palabras clave", "Válvulas, bombas y juntas"],
      ["Zonas de interés", "País Vasco, Navarra"],
    ],
  },
};

/** "Ajustes" of a mini-app: the context it works with (master data) and its routine. */
export async function AppSettings({ slug }: { slug: string }) {
  const app = (await getApp(slug))!;
  const master = MASTER[slug];
  return (
    <>
      <PageHead app={app.name} title="Ajustes" />
      <div className="stack">
        <Box title={master.title}>
          {master.rows.map(([t, v]) => (
            <Pref key={t} title={t} desc={v}>
              <ModalTrigger className="basic" title={t} label="Ver">
                <p>
                  {v.endsWith(".xlsx")
                    ? `${v} se sincroniza cada noche desde el AS/400. La última carga terminó sin errores.`
                    : `Valor actual: ${v}.`}
                </p>
                <Hint>En la demo estos datos son de solo lectura.</Hint>
                <CloseButton />
              </ModalTrigger>
            </Pref>
          ))}
        </Box>
        <Box title="Automatización">
          <Pref
            title={`${app.routineName} a las ${app.routineTime}`}
            desc={app.routinePaused ? "En pausa" : `Activa / ${app.routineDays}`}
          >
            <Link href="/ajustes/agentes/obe" className="basic">
              Configurar agente
            </Link>
          </Pref>
        </Box>
      </div>
    </>
  );
}
