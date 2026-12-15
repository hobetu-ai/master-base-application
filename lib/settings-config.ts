import {
  Bot,
  Brain,
  Code,
  Cpu,
  Laptop,
  Layers,
  Library,
  type LucideIcon,
  Mic,
  Palette,
  Plug,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Variable,
  Wrench,
} from "lucide-react";

export type SectionKey =
  | "preferencias"
  | "conexiones"
  | "privacidad"
  | "personas"
  | "areas"
  | "costes"
  | "agentes-plataforma"
  | "modelos"
  | "agentes"
  | "habilidades"
  | "memoria"
  | "variables"
  | "transcripcion"
  | "ordenador"
  | "cerebro"
  | "documentos"
  | "avanzado"
  | "desarrolladores";

export type Section = { key: SectionKey; label: string; hint: string; icon: LucideIcon; group: string };

export const SECTIONS: Section[] = [
  { key: "preferencias", label: "Preferencias", hint: "Idioma, tema, apariencia, Obe vigía, horario y avisos en el móvil", icon: Palette, group: "Personal" },
  { key: "conexiones", label: "Conexiones", hint: "Gmail, Google Drive, calendario, correo, Excel, permisos y herramientas", icon: Plug, group: "Personal" },
  { key: "privacidad", label: "Datos y privacidad", hint: "Descarga y eliminación de datos personales", icon: ShieldCheck, group: "Personal" },
  { key: "personas", label: "Personas", hint: "Miembros, invitaciones y acceso", icon: Users, group: "Empresa" },
  { key: "areas", label: "Áreas", hint: "Equipos y reglas", icon: Layers, group: "Empresa" },
  { key: "costes", label: "Costes", hint: "Consumo, chats y automatizaciones", icon: Receipt, group: "Empresa" },
  { key: "agentes-plataforma", label: "Agentes de plataforma", hint: "Plantillas del operador", icon: Bot, group: "Plataforma" },
  { key: "modelos", label: "Modelos de IA", hint: "Modelo por defecto, suscripciones, idioma y límites", icon: Cpu, group: "Avanzado" },
  { key: "agentes", label: "Agentes", hint: "Apps, rutinas, instrucciones y permisos", icon: Bot, group: "Avanzado" },
  { key: "habilidades", label: "Habilidades", hint: "Procedimientos y habilidades compartidas", icon: Sparkles, group: "Avanzado" },
  { key: "memoria", label: "Memoria", hint: "Recuerdos y autonomía", icon: Brain, group: "Avanzado" },
  { key: "variables", label: "Variables", hint: "Valores para las automatizaciones", icon: Variable, group: "Avanzado" },
  { key: "transcripcion", label: "Transcripción", hint: "Audio y reconocimiento local", icon: Mic, group: "Avanzado" },
  { key: "ordenador", label: "Este ordenador", hint: "Acceso local y carpetas", icon: Laptop, group: "Avanzado" },
  { key: "cerebro", label: "Cerebro", hint: "Conocimiento del área", icon: Brain, group: "Avanzado" },
  { key: "documentos", label: "Documentos del Cerebro", hint: "Biblioteca, peticiones y propuestas", icon: Library, group: "Avanzado" },
  { key: "avanzado", label: "Avanzado", hint: "Correo, acciones, registros y diagnóstico", icon: Wrench, group: "Avanzado" },
  { key: "desarrolladores", label: "Para desarrolladores", hint: "Programas externos, códigos de acceso y MCP", icon: Code, group: "Avanzado" },
];

export const GROUPS = ["Personal", "Empresa", "Plataforma", "Avanzado"] as const;

export const sectionByKey = (k: string) => SECTIONS.find((s) => s.key === k);

/** Which sections a simulated profile/device can see ("Vista de prueba"). */
export function availableSections(rol: string, dispositivo: string): SectionKey[] {
  const admin = rol === "Administrador" || rol === "Operador";
  const rules: Partial<Record<SectionKey, boolean>> = {
    areas: admin,
    cerebro: rol !== "Miembro",
    "agentes-plataforma": rol === "Operador",
    ordenador: dispositivo === "Escritorio",
    transcripcion: dispositivo === "Escritorio",
  };
  return SECTIONS.filter((s) => rules[s.key] ?? true).map((s) => s.key);
}

/** Default preference values. Only overrides are stored in the `settings` table. */
export const DEFAULT_SETTINGS = {
  rol: "Administrador",
  dispositivo: "Web",
  empresa: "Empresa de ejemplo",
  idioma: "Español",
  tema: "Claro",
  vigia: true,
  freq: "30 min",
  desde: "08:00",
  hasta: "19:00",
  labor: true,
  urg: true,
  tz: "Europa / Madrid",
  max: "3",
  push: false,
  periodo: "Este mes",
  zona: "Personal",
  mode: "Proponer cambios",
  model: "Claude Sonnet",
  lang: "Español",
  cost: "3",
  team: "Operaciones",
  audio: false,
  audiolang: "Automático",
  host: false,
  limit: "10",
  approval: true,
};

export type Settings = typeof DEFAULT_SETTINGS & Record<string, unknown>;
