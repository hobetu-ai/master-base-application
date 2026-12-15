"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Link that gets an active class. `match` decides when it is active: exact paths,
 * a prefix ("/apps/pedidos/*") or numeric id segments ("/apps/pedidos/:n", "/apps/pedidos/:n/exportar").
 */
export function isActive(pathname: string, m: string) {
  if (m.endsWith("/*")) return pathname === m.slice(0, -2) || pathname.startsWith(m.slice(0, -1));
  if (m.includes(":n")) return new RegExp(`^${m.replaceAll(":n", "\\d+")}$`).test(pathname);
  return pathname === m;
}

export function NavLink({
  href,
  match,
  className = "",
  activeClass = "on",
  children,
}: {
  href: string;
  match?: string | string[];
  className?: string;
  activeClass?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const rules = match ?? [href];
  const active = (Array.isArray(rules) ? rules : [rules]).some((m) => isActive(pathname, m));
  return (
    <Link href={href} className={`${className} ${active ? activeClass : ""}`.trim()}>
      {children}
    </Link>
  );
}
