"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { setSetting } from "@/lib/actions";
import { GROUPS, SECTIONS, type SectionKey } from "@/lib/settings-config";
import { SelectControl } from "../client/controls";
import { CloseButton, ModalTrigger } from "../client/modal";
import { ArrowLeft, ChevronDown, Search, SlidersHorizontal } from "../icons";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** "Vista de prueba": simulate another profile or device to see which sections appear. */
export function SimButton({ rol, dispositivo, compact }: { rol: string; dispositivo: string; compact?: boolean }) {
  return (
    <ModalTrigger
      className="txt"
      title="Vista de prueba"
      label={
        compact ? (
          <>
            {rol} / {dispositivo}
            <ChevronDown size={13} />
          </>
        ) : (
          <>
            <SlidersHorizontal />
            Vista de prueba
          </>
        )
      }
    >
      <p>Explora qué apartados aparecen según el perfil y el dispositivo. Este selector solo existe en la demo.</p>
      <div className="box">
        <SelectControl
          title="Perfil"
          options={["Administrador", "Miembro", "Responsable de área", "Operador"]}
          value={rol}
          action={setSetting.bind(null, "rol")}
        />
        <SelectControl title="Dispositivo" options={["Web", "Escritorio"]} value={dispositivo} action={setSetting.bind(null, "dispositivo")} />
      </div>
      <CloseButton>Listo</CloseButton>
    </ModalTrigger>
  );
}

export function SettingsNav({ available, rol, dispositivo }: { available: SectionKey[]; rol: string; dispositivo: string }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  // Last page visited outside Ajustes (stored by <ShellEvents>).
  const back = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem("obe:last") || "/",
    () => "/",
  );

  const current = pathname.split("/")[2] ?? "preferencias";
  const words = norm(q).split(" ").filter(Boolean);
  const visible = SECTIONS.filter(
    (s) => available.includes(s.key) && words.every((w) => norm(`${s.label} ${s.hint}`).includes(w)),
  );

  const link = (s: (typeof SECTIONS)[number]) => (
    <Link key={s.key} href={`/ajustes/${s.key}`} className={s.key === current ? "on" : ""}>
      <s.icon />
      {s.label}
    </Link>
  );

  return (
    <>
      <Link href={back}>
        <ArrowLeft />
        Volver a obe
      </Link>
      <h2>Ajustes</h2>
      <label className="lookup">
        <Search size={15} />
        <input name="buscar" aria-label="Buscar en ajustes" placeholder="Buscar en ajustes" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {GROUPS.map((g) => {
        const items = visible.filter((s) => s.group === g);
        if (!items.length) return null;
        if (g === "Avanzado")
          return (
            <details key={`${g}-${q ? "q" : ""}`} open={!!q || items.some((s) => s.key === current)}>
              <summary>Avanzado</summary>
              {items.map(link)}
            </details>
          );
        return (
          <div key={g}>
            <div className="label">{g}</div>
            {items.map(link)}
          </div>
        );
      })}
      {!visible.length && <p className="pad muted">Sin resultados</p>}
      <hr />
      <SimButton rol={rol} dispositivo={dispositivo} />
    </>
  );
}
