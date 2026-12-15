"use client";

import { usePathname } from "next/navigation";
import { APP_NAV, type AppNavIcon } from "@/lib/app-nav";
import { CalendarDays, CirclePlay, History, List, Mail, Package, SlidersHorizontal } from "../icons";
import { NavGroup } from "./nav-group";
import { NavLink } from "./nav-link";

const ICONS: Record<AppNavIcon, typeof CirclePlay> = {
  start: CirclePlay,
  history: History,
  settings: SlidersHorizontal,
  list: List,
  mail: Mail,
  meetings: CalendarDays,
};

/**
 * Mini-apps in the sidebar: each pinned app as a collapsible group with its own entries
 * (Inicio / Histórico / Ajustes), plus the app you are in if it is not pinned.
 */
export function AppNav({ apps }: { apps: { slug: string; name: string; pinned: boolean; pending: number }[] }) {
  const pathname = usePathname();
  const shown = apps.filter((a) => a.pinned || pathname === `/apps/${a.slug}` || pathname.startsWith(`/apps/${a.slug}/`));
  return shown.map((a) => (
    <div key={a.slug}>
      <hr />
      <NavGroup id={`app-${a.slug}`} title={a.name} icon={<Package size={14} />} match={`/apps/${a.slug}/*`} badge={a.pending}>
        {(APP_NAV[a.slug] ?? [{ href: `/apps/${a.slug}`, label: "Inicio", icon: "start" as const }]).map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <NavLink key={item.href} href={item.href} match={item.match} className="subnav">
              <Icon size={16} />
              {item.label}
            </NavLink>
          );
        })}
      </NavGroup>
    </div>
  ));
}
