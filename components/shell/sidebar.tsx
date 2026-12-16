import Link from "next/link";
import { getCurrentMember, getSettings, getSidebar, getUsageMeter } from "@/lib/data";
import { AgentAvatar } from "../avatar";
import { ActionButton } from "../client/action-button";
import { CloseButton, ModalTrigger } from "../client/modal";
import { AppNav } from "../client/app-nav";
import { NavLink } from "../client/nav-link";
import { ThemeSync } from "../client/shell-events";
import { CircleUserRound, House, RotateCcw, Settings } from "../icons";
import { Badge, Hint } from "../ui";
import { resetDemo } from "@/lib/actions";

export async function Sidebar() {
  const [{ apps, obe }, me, settings, usage] = await Promise.all([
    getSidebar(),
    getCurrentMember(),
    getSettings(),
    getUsageMeter(),
  ]);
  return (
    <>
      <ThemeSync theme={String(settings.tema)} />
      <NavLink href="/">
        <House />
        Inicio
      </NavLink>
      <AppNav apps={apps.map(({ slug, name, pinned, pending }) => ({ slug, name, pinned, pending }))} />
      <hr />
      {/* One agent: Obe files every conversation under its department. */}
      <NavLink href="/obe" match="/obe/*" className="agent">
        <AgentAvatar avatar={obe.avatar} size={26} />
        <span className="grow">{obe.name}</span>
        <Badge n={obe.pending} />
      </NavLink>
      <div style={{ flex: 1, minHeight: 35 }} />
      {/* How much of the week's AI allowance is used. Once people work in the chat, they will want to know. */}
      <Link href="/ajustes/costes" className="usage" title={`Uso de IA esta semana: ${usage.share} % del plan`}>
        <span className="row between">
          <small>Uso de la semana</small>
          <small>{usage.share} %</small>
        </span>
        <span className="progress">
          <span style={{ width: `${usage.share}%` }} />
        </span>
      </Link>
      <NavLink href="/ajustes/preferencias" match="/ajustes/*">
        <Settings />
        Ajustes
      </NavLink>
      <ModalTrigger
        title="Cuenta"
        label={
          <>
            <CircleUserRound />
            Cuenta
          </>
        }
      >
        <p>{me?.name}</p>
        <small>
          {String(settings.empresa)} / Espacio de demostración · {me?.role}
        </small>
        <Hint>Los datos viven en Postgres. Restablecer la demo vuelve a cargar los datos de ejemplo de hoy.</Hint>
        <div className="row wrap">
          <ActionButton action={resetDemo} flash="Demo restablecida" closeModal>
            <RotateCcw size={15} />
            Restablecer demo
          </ActionButton>
          <CloseButton>Cerrar</CloseButton>
        </div>
      </ModalTrigger>
    </>
  );
}

export function SidebarSkeleton() {
  return (
    <div aria-busy style={{ padding: "4px 6px" }}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="skel" style={{ height: 30, margin: i === 1 || i === 3 ? "24px 0 10px" : "0 0 10px" }} />
      ))}
    </div>
  );
}
