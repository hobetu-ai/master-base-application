import "server-only";

import { and, asc, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { eur } from "./format";
import { orderTxt } from "./order-txt";
import { DEFAULT_SETTINGS, type Settings } from "./settings-config";
import { STATUS_LABEL } from "./vigia";

/** Every read happens at request time (Cache Components treats DB IO as dynamic). */
const ready = () => connection();

/* ───────────────────────── Workspace ───────────────────────── */

export const getCurrentMember = cache(async () => {
  await ready();
  const [me] = await db.select().from(s.members).where(eq(s.members.isCurrent, true)).limit(1);
  return me;
});

export const getSettings = cache(async (): Promise<Settings> => {
  await ready();
  const rows = await db.select().from(s.settings);
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
});

/* ───────────────────────── Obe & departments ───────────────────────── */

/** Open decisions per department (app id). */
const pendingCounts = cache(async () => {
  await ready();
  const rows = await db
    .select({ appId: s.decisions.appId, n: count() })
    .from(s.decisions)
    .where(isNull(s.decisions.resolution))
    .groupBy(s.decisions.appId);
  return new Map(rows.map((r) => [r.appId, Number(r.n)]));
});

/** The agents table holds a single row, Obe. `pending` counts every department's open decisions. */
export const getAgents = cache(async () => {
  await ready();
  const [agents, pending] = await Promise.all([db.select().from(s.agents).orderBy(asc(s.agents.sort)), pendingCounts()]);
  const total = [...pending.values()].reduce((a, b) => a + b, 0);
  return agents.map((a) => ({ ...a, pending: total }));
});

export type AgentWithPending = Awaited<ReturnType<typeof getAgents>>[number];

export const getAgent = cache(async (slug: string) => {
  const agents = await getAgents();
  return agents.find((a) => a.slug === slug) ?? null;
});

export const getObe = cache(async () => (await getAgent("obe"))!);

export const getApps = cache(async () => {
  await ready();
  const [apps, pending] = await Promise.all([db.select().from(s.apps).orderBy(asc(s.apps.sort)), pendingCounts()]);
  return apps.map((app) => ({ ...app, pending: pending.get(app.id) ?? 0 }));
});

export type AppWithPending = Awaited<ReturnType<typeof getApps>>[number];

/** How a bot is named after "Obe · ": every Vigía bot (a routine) speaks as Vigía. */
export const botLabel = (app: { kind: string; name: string }) => (app.kind === "vigia" ? "Vigía" : app.name);

export const getApp = cache(async (slug: string) => {
  const apps = await getApps();
  return apps.find((a) => a.slug === slug) ?? null;
});

export async function getSidebar() {
  const [apps, obe] = await Promise.all([getApps(), getObe()]);
  // Vigía bots have no screens.
  return { apps: apps.filter((a) => a.kind !== "vigia"), obe };
}

/* ───────────────────────── Decisions ───────────────────────── */

export async function getDecisions() {
  await ready();
  return db.select().from(s.decisions).orderBy(asc(s.decisions.id));
}

/** The decision about a record, with the conversation where Obe asked it. */
export async function getDecisionFor(kind: "order" | "tender", recordId: number) {
  await ready();
  const [row] = await db
    .select({ decision: s.decisions, sessionId: s.sessions.id })
    .from(s.decisions)
    .leftJoin(s.sessions, eq(s.sessions.decisionId, s.decisions.id))
    .where(and(eq(s.decisions.recordKind, kind), eq(s.decisions.recordId, recordId)))
    .limit(1);
  return row ? { ...row.decision, sessionId: row.sessionId } : null;
}

export type DecisionWithSession = NonNullable<Awaited<ReturnType<typeof getDecisionFor>>>;

/* ───────────────────────── Conversations with Obe ───────────────────────── */

/** Every conversation, newest first, with its department and whether it waits on a decision. */
export const getSessions = cache(async () => {
  await ready();
  const rows = await db
    .select({ session: s.sessions, app: s.apps, decision: s.decisions })
    .from(s.sessions)
    .leftJoin(s.apps, eq(s.sessions.appId, s.apps.id))
    .leftJoin(s.decisions, eq(s.sessions.decisionId, s.decisions.id))
    .orderBy(desc(s.sessions.updatedAt), desc(s.sessions.id));
  return rows.map((r) => ({
    ...r.session,
    app: r.app,
    waiting: !!r.decision && !r.decision.resolution,
  }));
});

export type SessionSummary = Awaited<ReturnType<typeof getSessions>>[number];

export async function getSession(id: number) {
  await ready();
  const [row] = await db
    .select({ session: s.sessions, app: s.apps, decision: s.decisions })
    .from(s.sessions)
    .leftJoin(s.apps, eq(s.sessions.appId, s.apps.id))
    .leftJoin(s.decisions, eq(s.sessions.decisionId, s.decisions.id))
    .where(eq(s.sessions.id, id))
    .limit(1);
  if (!row) return null;
  const also = row.session.alsoIn.length
    ? await db.select({ name: s.apps.name, kind: s.apps.kind }).from(s.apps).where(inArray(s.apps.id, row.session.alsoIn))
    : [];
  return {
    ...row.session,
    app: row.app,
    /** Every bot it is filed in, first one first ("Vigía" once for any number of routines). */
    departments: [...new Set([row.app, ...also].filter((a): a is { name: string; kind: string } => !!a).map(botLabel))],
    decision: row.decision,
    messages: await getMessages(id),
  };
}

export type SessionWithMessages = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** The conversation the side panel of a mini-app opens: the department's latest one that is not a decision. */
export async function getPanelSession(appSlug: string) {
  await ready();
  const [row] = await db
    .select({ id: s.sessions.id })
    .from(s.sessions)
    .innerJoin(s.apps, or(eq(s.sessions.appId, s.apps.id), sql`${s.apps.id} = any(${s.sessions.alsoIn})`))
    .where(and(eq(s.apps.slug, appSlug), isNull(s.sessions.decisionId)))
    .orderBy(desc(s.sessions.updatedAt), desc(s.sessions.id))
    .limit(1);
  return row ? getSession(row.id) : null;
}

export async function getMessages(sessionId: number) {
  await ready();
  const rows = await db
    .select()
    .from(s.messages)
    .where(eq(s.messages.sessionId, sessionId))
    .orderBy(asc(s.messages.createdAt), asc(s.messages.id));
  return Promise.all(rows.map(async (m) => ({ ...m, card: m.output ? await outputCard(m.output) : null })));
}

/** The file a department made in the chat (an order's TXT). */
export type FileCard = {
  type: "file";
  app: string;
  record: string;
  appName: string;
  fileName: string;
  title: string;
  text: string;
  download: string;
  label: string;
  open: string;
  note: string | null;
};

/** A Vigía bot's routine, as its card in the chat shows it. */
export type RoutineCardData = {
  type: "routine";
  id: number;
  name: string;
  description: string;
  when: string;
  /** "Obe · Correos": the bots the routine hands its work to. */
  wakes: string[];
  status: string;
  statusLabel: string;
};

export type OutputCard = FileCard | RoutineCardData;

/**
 * What a department made in the chat, read from the database on every render: what the chat
 * shows is always what the download gives, after edits here or in the mini-app. A routine's card
 * always shows its current state. A department whose process ends in a file adds its case here.
 */
export async function outputCard({ app, record }: s.MessageOutput): Promise<OutputCard | null> {
  switch (app) {
    case "vigia": {
      const apps = await db.select().from(s.apps);
      const bot = apps.find((a) => a.id === Number(record));
      if (!bot) return null;
      const status = bot.routineStatus ?? "activa";
      return {
        type: "routine",
        id: bot.id,
        name: bot.name,
        description: bot.description,
        when: `${bot.routineDays} · ${bot.routineTime}`,
        wakes: bot.wakes.map((slug) => apps.find((a) => a.slug === slug)?.name ?? slug).map((n) => `Obe · ${n}`),
        status,
        statusLabel: STATUS_LABEL[status] ?? status,
      };
    }
    case "pedidos": {
      const o = await getOrder(Number(record));
      if (!o) return null;
      return {
        type: "file",
        app,
        record,
        appName: "Pedidos",
        fileName: `pedido-${o.number}.txt`,
        title: `${o.customer.name} · ${eur(o.total)}`,
        text: orderTxt(o),
        download: `/api/pedidos/${o.number}`,
        label: "Descargar TXT",
        open: `/apps/pedidos/${o.number}`,
        note:
          o.status === "cancelado"
            ? "Este pedido está cancelado."
            : o.status === "por_revisar"
              ? "Obe tiene una pregunta pendiente sobre este pedido."
              : null,
      };
    }
  }
  return null;
}


/* ───────────────────────── Home ───────────────────────── */

/** One of Obe's bots: `proceso` runs a piece of work, `sistema` owns a system it goes through. */
export type Bot = { name: string; kind: string };

/**
 * Inicio: what is waiting for a person, newest first. Each one opens the conversation where Obe asked,
 * in its department's folder. `bots` are the bots working on it, in order: the system bots it came
 * through (Correos, Reuniones), the department's process bot, any other process bot it involves,
 * and the system the answer is written to (the AS/400, Synergy).
 */
export const getPending = cache(async () => {
  await ready();
  const [rows, apps] = await Promise.all([
    db
      .select({ decision: s.decisions, sessionId: s.sessions.id, alsoIn: s.sessions.alsoIn, app: s.apps.name, kind: s.apps.kind })
      .from(s.decisions)
      .innerJoin(s.apps, eq(s.decisions.appId, s.apps.id))
      .leftJoin(s.sessions, eq(s.sessions.decisionId, s.decisions.id))
      .where(isNull(s.decisions.resolution))
      .orderBy(desc(s.decisions.createdAt), asc(s.decisions.id)),
    db.select().from(s.apps).orderBy(asc(s.apps.sort)),
  ]);
  return rows.map((r) => {
    const system = r.decision.payload?.system;
    const also = apps.filter((a) => r.alsoIn?.includes(a.id)).map((a) => ({ name: a.name, kind: a.kind }));
    const bots: Bot[] = [
      ...also.filter((b) => b.kind === "sistema"),
      { name: r.app, kind: r.kind },
      ...also.filter((b) => b.kind !== "sistema"),
      ...(system ? [{ name: system, kind: "sistema" }] : []),
    ];
    return { ...r.decision, sessionId: r.sessionId, app: r.app, bots };
  });
});

/** System bots without screens of their own (the AS/400, Synergy): the systems decisions write to. */
export async function getSystems() {
  await ready();
  const rows = await db
    .selectDistinct({ name: sql<string>`${s.decisions.payload}->>'system'` })
    .from(s.decisions)
    .where(sql`${s.decisions.payload}->>'system' is not null`);
  return rows.map((r) => r.name).sort();
}

/** The plan's weekly AI allowance in dollars (demo figure). */
export const WEEKLY_ALLOWANCE = 12;

/** How much of this week's allowance is used: the bar above Ajustes. */
export async function getUsageMeter() {
  const used = (await getUsage("week")).reduce((t, u) => t + u.amount, 0);
  return { used, allowance: WEEKLY_ALLOWANCE, share: Math.min(100, Math.round((used * 100) / WEEKLY_ALLOWANCE)) };
}

/* ───────────────────────── Pedidos ───────────────────────── */

export async function getOrders() {
  await ready();
  return db
    .select({
      id: s.orders.id,
      number: s.orders.number,
      customer: s.customers.name,
      loadedAt: s.orders.loadedAt,
      total: s.orders.total,
      status: s.orders.status,
    })
    .from(s.orders)
    .innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
    .orderBy(desc(s.orders.loadedAt));
}

export async function getOrder(number: number) {
  await ready();
  const [row] = await db
    .select({ order: s.orders, customer: s.customers })
    .from(s.orders)
    .innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
    .where(eq(s.orders.number, number))
    .limit(1);
  if (!row) return null;
  const [lines, decision] = await Promise.all([
    db.select().from(s.orderLines).where(eq(s.orderLines.orderId, row.order.id)).orderBy(asc(s.orderLines.position)),
    getDecisionFor("order", row.order.id),
  ]);
  return { ...row.order, customer: row.customer, lines, decision };
}

/* ───────────────────────── Oportunidades ───────────────────────── */

export async function getTenders() {
  await ready();
  return db.select().from(s.tenders).orderBy(asc(s.tenders.code));
}

export async function getTender(code: number) {
  await ready();
  const [t] = await db.select().from(s.tenders).where(eq(s.tenders.code, code)).limit(1);
  if (!t) return null;
  return { ...t, decision: await getDecisionFor("tender", t.id) };
}

/* ───────────────────────── Correos y Reuniones ───────────────────────── */

export async function getInbox(kind: "email" | "meeting") {
  await ready();
  return db.select().from(s.inboxItems).where(eq(s.inboxItems.kind, kind)).orderBy(desc(s.inboxItems.receivedAt));
}

/* ───────────────────────── Ajustes ───────────────────────── */

export async function getMembers() {
  await ready();
  return db.select().from(s.members).orderBy(asc(s.members.id));
}

export async function getAreas() {
  await ready();
  return db.select().from(s.areas).orderBy(asc(s.areas.id));
}

export async function getConnections() {
  await ready();
  return db.select().from(s.connections).orderBy(asc(s.connections.sort));
}

export async function getMemories() {
  await ready();
  return db.select().from(s.memories).orderBy(asc(s.memories.id));
}

export async function getVariables() {
  await ready();
  return db.select().from(s.variables).orderBy(asc(s.variables.id));
}

export async function getUsage(period: "month" | "week") {
  await ready();
  const rows = await db.select().from(s.aiUsage).where(eq(s.aiUsage.period, period)).orderBy(asc(s.aiUsage.id));
  return rows.map((r) => ({ department: r.department, amount: Number(r.amount) }));
}

export async function getDocuments() {
  await ready();
  return db.select().from(s.documents).orderBy(asc(s.documents.id));
}

export async function getActivity() {
  await ready();
  return db.select().from(s.activity).orderBy(desc(s.activity.at)).limit(8);
}
