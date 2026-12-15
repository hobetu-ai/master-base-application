"use client";

import { usePathname } from "next/navigation";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown } from "../icons";
import { Badge } from "../ui";
import { isActive } from "./nav-link";

const EVENT = "obe:nav";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** Whether a sidebar group is folded. Remembered per browser; every group starts open. */
function useCollapsed(key: string) {
  const collapsed = useSyncExternalStore(subscribe, () => read(key), () => false);
  const toggle = () => {
    try {
      localStorage.setItem(key, collapsed ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return [collapsed, toggle] as const;
}

/**
 * A collapsible section of a side list: a mini-app with Inicio / Histórico / Ajustes in the sidebar,
 * or a department folder in Obe's conversation list.
 * When folded, the header turns purple if you are inside it and keeps the pending count visible.
 */
export function NavGroup({
  id,
  title,
  icon,
  match,
  badge = 0,
  children,
}: {
  id: string;
  title: string;
  icon?: ReactNode;
  /** Routes that belong to the group, as in NavLink (e.g. "/apps/pedidos/*"). */
  match: string | string[];
  badge?: number;
  children: ReactNode;
}) {
  const [collapsed, toggle] = useCollapsed(`obe:nav:${id}`);
  const pathname = usePathname();
  const inside = (Array.isArray(match) ? match : [match]).some((m) => isActive(pathname, m));
  const panel = useId();
  return (
    <div className={collapsed ? "navgroup closed" : "navgroup"}>
      <button
        type="button"
        className={collapsed && inside ? "grouphead inside" : "grouphead"}
        aria-expanded={!collapsed}
        aria-controls={panel}
        title={collapsed ? `Mostrar ${title}` : `Ocultar ${title}`}
        onClick={toggle}
      >
        {icon}
        <span className="grow">{title}</span>
        {collapsed && <Badge n={badge} />}
        <ChevronDown size={14} className="chev" />
      </button>
      <div id={panel} hidden={collapsed}>
        {children}
      </div>
    </div>
  );
}
