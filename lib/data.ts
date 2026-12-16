import "server-only";

import { and, asc, count, desc, eq, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/db";
import * as s from "@/db/schema";
import { eur } from "./format";
import { orderTxt } from "./order-txt";
import { DEFAULT_SETTINGS, type Settings } from "./settings-config";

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

export const getApp = cache(async (slug: string) => {
  const apps = await getApps();
  return apps.find((a) => a.slug === slug) ?? null;
});

export async function getSidebar() {
  const [apps, obe] = await Promise.all([getApps(), getObe()]);
  return { apps, obe };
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
  return { ...row.session, app: row.app, decision: row.decision, messages: await getMessages(id) };
}

export type SessionWithMessages = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** The conversation the side panel of a mini-app opens: the department's latest one that is not a decision. */
export async function getPanelSession(appSlug: string) {
  await ready();
  const [row] = await db
    .select({ id: s.sessions.id })
    .from(s.sessions)
    .innerJoin(s.apps, eq(s.sessions.appId, s.apps.id))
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

/**
 * The file a department made in the chat, read from the database on every render: what the chat
 * shows is always what the download gives, after edits here or in the mini-app.
 * A department whose process ends in a file adds its case here.
 */
export async function outputCard({ app, record }: s.MessageOutput) {
  switch (app) {
    case "pedidos": {
      const o = await getOrder(Number(record));
      if (!o) return null;
      return {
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

export type OutputCard = NonNullable<Awaited<ReturnType<typeof outputCard>>>;

/* ───────────────────────── Home ───────────────────────── */

/**
 * Inicio: what is waiting for a person, newest first. Each one opens the conversation where Obe asked,
 * in its department's folder.
 */
export async function getPending() {
  await ready();
  const rows = await db
    .select({ decision: s.decisions, sessionId: s.sessions.id, app: s.apps.name })
    .from(s.decisions)
    .innerJoin(s.apps, eq(s.decisions.appId, s.apps.id))
    .leftJoin(s.sessions, eq(s.sessions.decisionId, s.decisions.id))
    .where(isNull(s.decisions.resolution))
    .orderBy(desc(s.decisions.createdAt), asc(s.decisions.id));
  return rows.map((r) => ({ ...r.decision, sessionId: r.sessionId, app: r.app }));
}

/** The plan's monthly AI allowance in dollars (demo figure). */
export const MONTHLY_ALLOWANCE = 40;

/** How much of this month's allowance is used: the bar above Ajustes. */
export async function getUsageMeter() {
  const used = (await getUsage("month")).reduce((t, u) => t + u.amount, 0);
  return { used, allowance: MONTHLY_ALLOWANCE, share: Math.min(100, Math.round((used * 100) / MONTHLY_ALLOWANCE)) };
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

/* ───────────────────────── Emails y reuniones ───────────────────────── */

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
