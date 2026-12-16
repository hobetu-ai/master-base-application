/**
 * Navigation of each mini-app. It lives in the sidebar only: a mini-app has no tabs,
 * breadcrumbs or back links of its own, so there is a single place to move around.
 *
 * Every mini-app follows the same three entries:
 * - Inicio: the process, one step and one call to action per screen (input → review → export).
 * - Histórico: the table of everything the app has produced.
 * - Ajustes: the app's context (master data, routine).
 */

export type AppNavIcon = "start" | "history" | "settings" | "list" | "mail" | "meetings";

export type AppNavItem = {
  href: string;
  label: string;
  icon: AppNavIcon;
  /** When the entry is highlighted; defaults to its own href. See `isActive` in nav-link.tsx. */
  match?: string | string[];
};

export const APP_NAV: Record<string, AppNavItem[]> = {
  pedidos: [
    {
      href: "/apps/pedidos",
      label: "Inicio",
      icon: "start",
      match: ["/apps/pedidos", "/apps/pedidos/:n", "/apps/pedidos/:n/exportar"],
    },
    { href: "/apps/pedidos/historico", label: "Histórico", icon: "history" },
    { href: "/apps/pedidos/ajustes", label: "Ajustes", icon: "settings" },
  ],
  oportunidades: [
    {
      href: "/apps/oportunidades",
      label: "Licitaciones",
      icon: "list",
      match: ["/apps/oportunidades", "/apps/oportunidades/:n"],
    },
    { href: "/apps/oportunidades/ajustes", label: "Ajustes", icon: "settings" },
  ],
  emails: [
    { href: "/apps/emails", label: "Correos", icon: "mail", match: ["/apps/emails", "/apps/emails/correo/*"] },
  ],
  reuniones: [
    { href: "/apps/reuniones", label: "Reuniones", icon: "meetings", match: ["/apps/reuniones", "/apps/reuniones/*"] },
  ],
};

/** The steps of the Pedidos process, shown above each step's screen. */
export const ORDER_STEPS = ["Subir pedido", "Revisar datos", "Exportar TXT"] as const;
