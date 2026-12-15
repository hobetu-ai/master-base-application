import { connection } from "next/server";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { AgentAvatar } from "@/components/avatar";
import { ActionButton } from "@/components/client/action-button";
import { PromptForm } from "@/components/client/forms";
import { ModalTrigger } from "@/components/client/modal";
import { HomeFrame } from "@/components/home/home-frame";
import { CalendarDays, ChevronRight, Circle, Mail, Plus } from "@/components/icons";
import { Badge, Bar, Empty, Light, LineLink } from "@/components/ui";
import { addTask, archiveEntry, completeTask } from "@/lib/actions";
import { getHome, getOrderStats } from "@/lib/data";
import { relative } from "@/lib/format";
import Link from "next/link";

export const metadata = { title: "Inicio" };

const WORDS = ["Ninguna", "Una", "Dos", "Tres", "Cuatro", "Cinco", "Seis"];
const word = (n: number) => WORDS[n] ?? String(n);

export default function Page() {
  return (
    <HomeFrame>
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Bandeja />
      </Suspense>
    </HomeFrame>
  );
}

async function Bandeja() {
  await connection();
  const [{ apps, decisions, entries, tasks }, orders] = await Promise.all([getHome(), getOrderStats()]);
  const waiting = apps.filter((a) => a.pending > 0);

  const summary = (slug: string, n: number) =>
    ({
      pedidos: `${orders.total} pedidos revisados. ${word(n)} necesitan una decisión.`,
      oportunidades: `${word(n)} licitaciones requieren tu criterio.`,
    })[slug] ?? `${word(n)} asuntos esperan tu respuesta.`;

  return (
    <>
      <Bar title="Necesitan tu decisión">
        <small>
          {decisions.length} {decisions.length === 1 ? "pendiente" : "pendientes"}
        </small>
      </Bar>
      <div className="box">
        {waiting.length ? (
          waiting.map((a) => {
            // Opens the conversation where Obe asked the first question; its folder holds the rest.
            const first = decisions.find((d) => d.appId === a.id);
            return (
              <LineLink
                key={a.id}
                href={first?.sessionId ? `/obe/${first.sessionId}` : `/apps/${a.slug}`}
                icon={<AgentAvatar avatar={0} size={39} />}
                title={`Obe · ${a.name}`}
                sub={a.pending === 1 ? first?.question : summary(a.slug, a.pending)}
                end={<Badge n={a.pending} />}
              />
            );
          })
        ) : (
          <Empty>Todo resuelto por ahora.</Empty>
        )}
      </div>

      <Bar title="Entradas recientes" />
      <div className="box">
        {entries.length ? (
          entries.map((e) => (
            <ModalTrigger
              key={e.id}
              className="line"
              title={e.title}
              label={
                <>
                  <Light icon={e.kind === "meeting" ? CalendarDays : Mail} />
                  <div className="grow">
                    <b>{e.title}</b>
                    <small>{e.kind === "meeting" ? "Reuniones / Acuerdos y próximos pasos" : `Correo / ${e.subtitle}`}</small>
                  </div>
                  <time>{relative(e.receivedAt)}</time>
                  <ChevronRight size={15} />
                </>
              }
            >
              <p>{e.summary}</p>
              <div className="row wrap">
                <ActionButton action={archiveEntry.bind(null, e.id)} flash="Entrada archivada" closeModal>
                  Archivar
                </ActionButton>
                <Link
                  className="link"
                  href={e.kind === "meeting" ? `/apps/emails/reuniones/${e.id}` : `/apps/emails/correo/${e.id}`}
                >
                  Abrir en Emails y reuniones →
                </Link>
              </div>
            </ModalTrigger>
          ))
        ) : (
          <Empty>No hay entradas nuevas.</Empty>
        )}
      </div>

      <Bar title="Mis tareas">
        <ModalTrigger
          className="txt"
          title="Nueva tarea"
          label={
            <>
              <Plus size={15} />
              Añadir tarea
            </>
          }
        >
          <PromptForm action={addTask} placeholder="¿Qué tienes pendiente?" submit="Añadir tarea" flash="Tarea añadida" />
        </ModalTrigger>
      </Bar>
      <div className="box">
        {tasks.length ? (
          tasks.map((t) => (
            <ActionButton
              key={t.id}
              className="line"
              action={completeTask.bind(null, t.id)}
              ariaLabel="Marcar como hecha"
              flash="Tarea completada"
            >
              <Circle />
              {t.title}
            </ActionButton>
          ))
        ) : (
          <Empty>Sin tareas pendientes.</Empty>
        )}
      </div>
    </>
  );
}
