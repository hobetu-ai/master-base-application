import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/* ───────────────────────── Workspace & people ───────────────────────── */

export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull().default("Miembro"), // Administrador | Miembro
  isCurrent: boolean("is_current").notNull().default(false),
  invited: boolean("invited").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const areas = pgTable("areas", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  owner: text("owner").notNull(),
});

/** Key/value store for user preferences and simulated toggles. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ───────────────────────── Obe & departments ───────────────────────── */

/**
 * There is one agent, Obe. Each mini-app is a department behind it: Obe files every conversation
 * under the department it is about and answers with that department's knowledge.
 */
export const agents = pgTable("agents", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  /** 0..3, picks the avatar silhouette and palette */
  avatar: integer("avatar").notNull(),
  instructions: text("instructions").notNull(),
  skill: text("skill").notNull(),
  skillEnabled: boolean("skill_enabled").notNull().default(true),
  visibility: text("visibility").notNull().default("Solo yo"),
  helpRule: text("help_rule").notNull().default("Si hay dudas"),
  templateEnabled: boolean("template_enabled").notNull().default(true),
  autonomy: text("autonomy").notNull().default("Proponer"),
  sort: integer("sort").notNull(),
});

export const apps = pgTable("apps", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /**
   * Obe's bots come in two kinds. proceso: runs a piece of work (Pedidos, Oportunidades).
   * sistema: owns a system the work goes through (the mailbox, the meetings). Systems without
   * screens of their own (the AS/400, Synergy) appear only on decisions, as `payload.system`.
   */
  kind: text("kind").notNull().default("proceso"),
  description: text("description").notNull(),
  routineName: text("routine_name").notNull(),
  routineTime: text("routine_time").notNull(),
  routineDays: text("routine_days").notNull().default("Cada día"),
  routinePaused: boolean("routine_paused").notNull().default(false),
  pinned: boolean("pinned").notNull().default(false),
  screenshot: text("screenshot").notNull(),
  sort: integer("sort").notNull(),
});

/* ───────────────────────── Decisions & conversations ───────────────────────── */

export const decisions = pgTable("decisions", {
  id: serial("id").primaryKey(),
  /** The department that asks. */
  appId: integer("app_id").notNull().references(() => apps.id),
  /** order | tender | email (an email Obe read overnight) */
  recordKind: text("record_kind").notNull(),
  recordId: integer("record_id").notNull(),
  recordHref: text("record_href").notNull(),
  /**
   * What resolving it changes: delivery_address | line_material | tender, or, for emails Obe read:
   * reply (send the draft in `payload`) | order_change | order_cancel | new_customer | offer_link
   */
  effect: text("effect").notNull(),
  title: text("title").notNull(),
  /** The bold line on Inicio: what happened and what to do, in one plain sentence. */
  question: text("question").notNull(),
  context: text("context").notNull(),
  optionA: text("option_a").notNull(),
  optionB: text("option_b").notNull(),
  counterparty: text("counterparty").notNull(),
  amountLabel: text("amount_label").notNull(),
  /** Canned answer the agent gives when asked about this decision */
  followUp: text("follow_up"),
  /** What the effect needs (the draft reply, the change) and what Obe says after each option */
  payload: jsonb("payload").$type<DecisionPayload>(),
  resolution: text("resolution"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A conversation with Obe, filed in a department's folder (appId) or in General (null). */
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  appId: integer("app_id").references(() => apps.id),
  /**
   * Other departments the conversation is also filed in. A message about two of them (an order and
   * the email that brought it) goes to both bots, and the conversation shows in both folders.
   */
  alsoIn: integer("also_in").array().notNull().default([]),
  title: text("title").notNull(),
  /** Set when Obe opened the conversation to ask for a decision. */
  decisionId: integer("decision_id").references(() => decisions.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  sessionId: integer("session_id").notNull().references(() => sessions.id),
  /** agent | user */
  author: text("author").notNull(),
  /** briefing (daily summary) | text | resolution | route (Obe filed the conversation in a department) */
  kind: text("kind").notNull().default("text"),
  body: text("body").notNull(),
  /** The department (bot) that answered, when Obe asked one: its name labels the message. */
  department: text("department"),
  linkLabel: text("link_label"),
  linkHref: text("link_href"),
  /** A document the user dropped in the chat (an image keeps a small preview). */
  file: jsonb("file").$type<MessageFile>(),
  /** The file a department made from it (e.g. the TXT of an order), shown in the chat as a card. */
  output: jsonb("output").$type<MessageOutput>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DecisionPayload = {
  /** The email it came from (inbox item id), and how the Correos bot sorted it before passing it on. */
  mail?: number;
  triage?: string;
  /** The system the answer is written to ("AS/400", "Synergy"): its bot signs that message. */
  system?: string;
  /** reply: the draft Obe prepared */
  to?: string;
  subject?: string;
  body?: string;
  /** order_change */
  position?: string;
  units?: number;
  /** new_customer: the company, and the first order it sent */
  name?: string;
  address?: string;
  line?: { reference: string; concept: string; units: number; price: number };
  /** What Obe says once you choose option A or B ({code} and {order} are filled in) */
  doneA?: string;
  doneB?: string;
};
export type MessageFile = { name: string; type: string; size: number; thumb?: string };
export type MessageOutput = { app: string; record: string };

/* ───────────────────────── Pedidos ───────────────────────── */

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull(),
  defaultAddress: text("default_address").notNull(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  number: integer("number").notNull().unique(),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  loadedAt: timestamp("loaded_at", { withTimezone: true }).notNull(),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  /** por_revisar | preparado */
  status: text("status").notNull(),
  deliveryAddress: text("delivery_address"),
  documentAddress: text("document_address").notNull(),
  highlightAddress: boolean("highlight_address").notNull().default(false),
});

export const orderLines = pgTable("order_lines", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id),
  position: text("position").notNull(),
  reference: text("reference").notNull(),
  concept: text("concept").notNull(),
  units: integer("units").notNull(),
  designation: text("designation").notNull(),
  highlight: boolean("highlight").notNull().default(false),
});

/* ───────────────────────── Oportunidades ───────────────────────── */

export const tenders = pgTable("tenders", {
  id: serial("id").primaryKey(),
  code: integer("code").notNull().unique(),
  title: text("title").notNull(),
  entity: text("entity").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  detectedOn: date("detected_on").notNull(),
  deadline: date("deadline").notNull(),
  documentStatus: text("document_status").notNull().default("Leído"),
  /** no_gestionada | gestionada | ruido */
  status: text("status").notNull(),
  procedure: text("procedure").notNull().default("Abierto"),
  scope: text("scope").notNull(),
  submission: text("submission").notNull(),
});

/* ───────────────────────── Correos y Reuniones ───────────────────────── */

export const inboxItems = pgTable("inbox_items", {
  id: serial("id").primaryKey(),
  /** email | meeting */
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  body: text("body").notNull(),
  summary: text("summary").notNull(),
  nextStep: text("next_step"),
  linkLabel: text("link_label"),
  linkHref: text("link_href"),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  showOnHome: boolean("show_on_home").notNull().default(false),
  archived: boolean("archived").notNull().default(false),
});

/* ───────────────────────── Home ───────────────────────── */

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  done: boolean("done").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const initiatives = pgTable("initiatives", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  done: integer("done").notNull(),
  total: integer("total").notNull(),
  appId: integer("app_id").notNull().references(() => apps.id),
});

/* ───────────────────────── Settings data ───────────────────────── */

export const connections = pgTable("connections", {
  id: serial("id").primaryKey(),
  provider: text("provider").notNull(),
  connected: boolean("connected").notNull().default(false),
  permission: text("permission").notNull().default("Solo lectura"),
  toolName: text("tool_name").notNull(),
  toolEnabled: boolean("tool_enabled").notNull().default(true),
  sort: integer("sort").notNull(),
});

export const memories = pgTable("memories", {
  id: serial("id").primaryKey(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const variables = pgTable("variables", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
});

export const aiUsage = pgTable("ai_usage", {
  id: serial("id").primaryKey(),
  /** General or a department name */
  department: text("department").notNull(),
  /** month | week */
  period: text("period").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  area: text("area").notNull(),
});

export const activity = pgTable("activity", {
  id: serial("id").primaryKey(),
  source: text("source").notNull(),
  message: text("message").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export type Agent = typeof agents.$inferSelect;
export type App = typeof apps.$inferSelect;
export type Decision = typeof decisions.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type InboxItem = typeof inboxItems.$inferSelect;
