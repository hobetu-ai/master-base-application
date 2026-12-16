"use server";

import { and, desc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import * as s from "@/db/schema";
import { seed } from "@/db/seed-data";
import { editOutput, type Reply, readDocument, readOrder, replyFrom, routeOf, routesOf, titleFrom, VIGIA, vigiaReply } from "./departments";
import { goesToVigia, nextRun } from "./vigia";
import { SECTIONS } from "./settings-config";

/*
 * Server actions for the demo. There is no auth in this MVP: every action acts as the
 * seeded current member. Add a session check here before exposing the app publicly.
 */

const refreshAll = () => revalidatePath("/", "layout");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function log(source: string, message: string) {
  await db.insert(s.activity).values({ source, message });
}

/* ───────────────────────── Decisions ───────────────────────── */

export async function resolveDecision(decisionId: number, choice: string) {
  const [d] = await db.select().from(s.decisions).where(eq(s.decisions.id, decisionId)).limit(1);
  if (!d || d.resolution) return;
  if (choice !== d.optionA && choice !== d.optionB) throw new Error("Opción no válida");
  const yes = choice === d.optionA;
  const p = d.payload ?? {};
  // Filled in by the effect: what Obe made, for its confirmation.
  const made: { code?: string; order?: number } = {};

  await db.transaction(async (tx) => {
    await tx.update(s.decisions).set({ resolution: choice, resolvedAt: new Date() }).where(eq(s.decisions.id, d.id));

    switch (d.effect) {
      case "delivery_address":
        await tx
          .update(s.orders)
          .set({ deliveryAddress: choice, status: "preparado" })
          .where(eq(s.orders.id, d.recordId));
        break;
      case "line_material":
        await tx
          .update(s.orderLines)
          .set({ designation: `Junta 40 mm / ${choice}`, highlight: false })
          .where(eq(s.orderLines.orderId, d.recordId));
        await tx.update(s.orders).set({ status: "preparado" }).where(eq(s.orders.id, d.recordId));
        break;
      case "tender":
        await tx
          .update(s.tenders)
          .set({ status: choice === "Descartar" ? "descartada" : "gestionada" })
          .where(eq(s.tenders.id, d.recordId));
        break;
      case "order_change": {
        if (!yes || !p.position || !p.units) break;
        const lines = await tx.select().from(s.orderLines).where(eq(s.orderLines.orderId, d.recordId));
        const line = lines.find((l) => Number(l.position) === Number(p.position));
        if (!line) break;
        await tx.update(s.orderLines).set({ units: p.units }).where(eq(s.orderLines.id, line.id));
        // One line: the total follows its units.
        if (lines.length === 1 && line.units > 0) {
          const [o] = await tx.select().from(s.orders).where(eq(s.orders.id, d.recordId));
          const total = ((Number(o.total) / line.units) * p.units).toFixed(2);
          await tx.update(s.orders).set({ total }).where(eq(s.orders.id, d.recordId));
        }
        break;
      }
      case "order_cancel":
        if (yes) await tx.update(s.orders).set({ status: "cancelado" }).where(eq(s.orders.id, d.recordId));
        break;
      case "new_customer": {
        if (!yes || !p.name || !p.address || !p.line) break;
        const [{ code }] = await tx.select({ code: sql<string>`max(${s.customers.code}::int) + 1` }).from(s.customers);
        const [customer] = await tx
          .insert(s.customers)
          .values({ name: p.name, code: String(code), defaultAddress: p.address })
          .returning();
        const [{ max }] = await tx.select({ max: sql<number>`max(${s.orders.number})` }).from(s.orders);
        const [order] = await tx
          .insert(s.orders)
          .values({
            number: Number(max) + 1,
            customerId: customer.id,
            loadedAt: new Date(),
            total: (p.line.units * p.line.price).toFixed(2),
            status: "preparado",
            deliveryAddress: p.address,
            documentAddress: p.address,
          })
          .returning();
        await tx.insert(s.orderLines).values({
          orderId: order.id,
          position: "01",
          reference: p.line.reference,
          concept: p.line.concept,
          units: p.line.units,
          designation: p.line.concept,
        });
        made.code = customer.code;
        made.order = order.number;
        break;
      }
      // reply and offer_link change nothing here: the reply is sent (simulated) and the link recorded.
    }

    // Obe confirms in the conversation where it asked.
    const [session] = await tx.select().from(s.sessions).where(eq(s.sessions.decisionId, d.id));
    if (session) {
      const said = (yes ? p.doneA : p.doneB)
        ?.replace("{code}", made.code ?? "")
        .replace("{order}", String(made.order ?? ""));
      const fromEmail = d.recordKind === "email";
      // The bot that did it signs the message: the system's when the answer is written there, the
      // Correos bot when a reply goes out; otherwise the department's.
      const writes = yes || d.effect === "delivery_address";
      const department =
        d.effect === "reply" ? (yes ? "Correos" : null) : writes && p.system ? p.system : null;
      await tx.insert(s.messages).values({
        sessionId: session.id,
        author: "agent",
        kind: "resolution",
        department,
        body: said ?? `He resuelto el caso «${d.title}». Tu elección fue «${choice}».`,
        ...(made.order
          ? { linkLabel: `Ver pedido ${made.order}`, linkHref: `/apps/pedidos/${made.order}` }
          : {
              linkLabel: fromEmail ? "Ver el correo" : d.recordKind === "meeting" ? "Ver la reunión" : "Ver registro",
              linkHref: d.recordHref,
            }),
      });
      await tx.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
    }
  });

  const [app] = await db.select().from(s.apps).where(eq(s.apps.id, d.appId));
  await log(app?.name ?? "Obe", `${d.title}: ${choice}.`);
  refreshAll();
}

/** Send the reply Obe drafted, as the user left it, and close the decision. Sending is simulated. */
export async function sendReply(decisionId: number, body: string) {
  const [d] = await db.select().from(s.decisions).where(eq(s.decisions.id, decisionId)).limit(1);
  if (!d || d.resolution || d.effect !== "reply") return;
  const text = body.trim().slice(0, 4000);
  if (!text) throw new Error("La respuesta está vacía");
  await db
    .update(s.decisions)
    .set({ payload: { ...d.payload, body: text } })
    .where(eq(s.decisions.id, d.id));
  await resolveDecision(d.id, d.optionA);
}

/* ───────────────────────── Obe ───────────────────────── */

/** A document from the composer: its name, type and size, and a small preview when it is an image. */
function upload(f: s.MessageFile | null | undefined): s.MessageFile | null {
  if (!f || typeof f.name !== "string" || !f.name.trim()) return null;
  const thumb =
    typeof f.thumb === "string" && f.thumb.length < 700_000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f.thumb)
      ? f.thumb
      : undefined;
  return {
    name: f.name.trim().slice(0, 120),
    type: String(f.type ?? "").slice(0, 80),
    size: Math.max(0, Math.round(Number(f.size) || 0)),
    ...(thumb && { thumb }),
  };
}

/**
 * Send a message to Obe. Without `sessionId` it starts a conversation: in `app`'s folder when it is
 * written from a mini-app's side panel, otherwise in General until Obe recognises the department and
 * files it there. `path` is the screen the panel sits on, so the department can act on that record.
 *
 * A message can carry a document. A department that reads documents runs its whole process on it
 * and answers with the file it made (the order's TXT), which the chat shows and lets you edit. Later
 * messages in that conversation act on that record, as if its screen were open.
 */
export async function sendMessage(input: {
  sessionId: number | null;
  app?: string;
  text: string;
  path?: string | null;
  file?: s.MessageFile | null;
}): Promise<{ sessionId: number | null }> {
  const body = input.text.trim().slice(0, 2000);
  const file = upload(input.file);
  if (!body && !file) return { sessionId: input.sessionId };

  const apps = await db.select().from(s.apps);
  let session = input.sessionId
    ? (await db.select().from(s.sessions).where(eq(s.sessions.id, input.sessionId)).limit(1))[0]
    : undefined;
  if (input.sessionId && !session) throw new Error("Conversación no encontrada");
  const fresh = !session;
  if (!session) {
    const home = apps.find((a) => a.slug === input.app);
    [session] = await db
      .insert(s.sessions)
      .values({ appId: home?.id ?? null, title: titleFrom(body || file!.name) })
      .returning();
  }

  await db.insert(s.messages).values({ sessionId: session.id, author: "user", body, file });

  // A message about a routine goes to Vigía alone: the departments it names are the bots the routine
  // hands work to, not bots to ask. So does what is said about the routine in its own conversation,
  // or in a department's conversation it was made in ("a las 8", "pausa"). See `goesToVigia`.
  const routes = file ? [] : routesOf(body);
  const homeId = session.appId;
  const home = apps.find((a) => a.id === homeId);
  const inVigia = session.alsoIn.some((id) => apps.find((a) => a.id === id)?.kind === VIGIA);
  const routines = apps.filter((a) => a.kind === VIGIA && a.routineStatus !== "borrada").map((a) => a.name);
  if (!file && !session.decisionId && goesToVigia({ text: body, routes, home: home?.kind ?? null, inVigia, routines })) {
    await sleep(700);
    return answerAsVigia(session, body, fresh);
  }

  // Obe files the conversation under every department the message is about: a General one as soon
  // as it is clearly about one, and a filed one also under a second department it brings in (the
  // email behind an order). A document only files a General conversation, under the department that reads it.
  const about = (file ? (session.appId ? [] : [routeOf(body, true)]) : routes)
    .map((slug) => apps.find((a) => a.slug === slug))
    .filter((a): a is s.App => !!a);
  const filedIn = [session.appId, ...session.alsoIn];
  const added = session.decisionId ? [] : about.filter((a) => !filedIn.includes(a.id));
  if (added.length) {
    const appId = session.appId ?? added[0].id;
    const alsoIn = [...session.alsoIn, ...added.map((a) => a.id).filter((id) => id !== appId)];
    await db.update(s.sessions).set({ appId, alsoIn }).where(eq(s.sessions.id, session.id));
    const names = added.map((a) => a.name).join(" y en ");
    await db
      .insert(s.messages)
      .values({ sessionId: session.id, author: "agent", kind: "route", body: session.appId ? `${names} también` : names });
    session = { ...session, appId, alsoIn };
  }

  await sleep(file ? 1600 : 700); // a beat of "thinking" (or reading) so the reply feels real

  // The bots that answer: those the message is about among the conversation's, else its first one.
  const asked = about.filter((a) => a.id === session.appId || session.alsoIn.includes(a.id));
  const dept = asked.length === 1 && !file ? asked[0] : apps.find((a) => a.id === session.appId);
  if (!file && !session.decisionId && asked.length > 1) {
    const path = await screenOf(session.id, input.path ?? null);
    for (const a of asked) {
      const part = await replyFrom(a.slug, { text: body, path });
      await db.insert(s.messages).values({ sessionId: session.id, author: "agent", department: a.name, ...part });
    }
    await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
    refreshAll();
    return { sessionId: session.id };
  }
  let reply: Reply;
  let output: s.MessageOutput | null = null;
  if (session.decisionId) {
    const [d] = await db.select().from(s.decisions).where(eq(s.decisions.id, session.decisionId));
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)` })
      .from(s.messages)
      .where(and(eq(s.messages.sessionId, session.id), eq(s.messages.author, "user")));
    reply = d?.resolution
      ? { body: `Este caso ya está resuelto: «${d.resolution}».`, linkLabel: "Ver registro", linkHref: d.recordHref }
      : Number(n) <= 1 && d?.followUp
        ? { body: d.followUp }
        : { body: "Cuando elijas una opción, actualizo el registro y te lo confirmo aquí." };
  } else if (file) {
    const read = await readDocument(dept?.slug ?? null, file.name);
    if (read) {
      reply = read.reply;
      output = read.output;
      if (fresh) await db.update(s.sessions).set({ title: read.title }).where(eq(s.sessions.id, session.id));
    } else {
      reply = {
        body: `He guardado «${file.name}», pero en ${dept?.name ?? "esta conversación"} no leo documentos. Suéltalo en una conversación nueva y lo paso a Pedidos.`,
        linkLabel: "Nueva conversación",
        linkHref: "/obe",
      };
    }
  } else {
    reply = await replyFrom(dept?.slug ?? null, { text: body, path: await screenOf(session.id, input.path ?? null) });
  }

  await db.insert(s.messages).values({
    sessionId: session.id,
    author: "agent",
    // In a conversation filed in several departments, say which bot answered.
    department: session.alsoIn.length && !session.decisionId ? (dept?.name ?? null) : null,
    ...reply,
    output,
  });
  await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
  refreshAll();
  return { sessionId: session.id };
}

/**
 * Vigía's turn in a conversation: it files the conversation under the routine it is about (a new
 * Vigía bot, when it creates one) and answers with the routine's card.
 */
async function answerAsVigia(session: s.Session, body: string, fresh: boolean) {
  const { reply, output, bot } = await vigiaReply({ sessionId: session.id, text: body });
  let { appId, alsoIn } = session;
  if (bot && appId !== bot.id && !alsoIn.includes(bot.id)) {
    const filed = appId !== null;
    if (filed) alsoIn = [...alsoIn, bot.id];
    else appId = bot.id;
    await db.update(s.sessions).set({ appId, alsoIn }).where(eq(s.sessions.id, session.id));
    await db
      .insert(s.messages)
      .values({ sessionId: session.id, author: "agent", kind: "route", body: filed ? "Vigía también" : "Vigía" });
  }
  if (fresh && bot) await db.update(s.sessions).set({ title: bot.name }).where(eq(s.sessions.id, session.id));
  await db.insert(s.messages).values({
    sessionId: session.id,
    author: "agent",
    department: alsoIn.length ? "Vigía" : null,
    ...reply,
    output,
  });
  await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
  refreshAll();
  return { sessionId: session.id };
}

/** "Crear rutina" on a draft routine's card: the Vigía bot starts working. */
export async function confirmRoutine(appId: number, sessionId: number) {
  const [bot] = await db
    .update(s.apps)
    .set({ routineStatus: "activa" })
    .where(and(eq(s.apps.id, appId), eq(s.apps.kind, VIGIA), eq(s.apps.routineStatus, "borrador")))
    .returning();
  if (!bot) return;
  const [session] = await db.select().from(s.sessions).where(eq(s.sessions.id, sessionId));
  const next = nextRun(bot.routineTime ?? "", bot.routineDays ?? "", new Date());
  if (session) {
    await db.insert(s.messages).values({
      sessionId,
      author: "agent",
      department: session.alsoIn.length ? "Vigía" : null,
      body: `Hecho: la rutina está en marcha.${next ? ` Se ejecuta por primera vez ${next}.` : ""}`,
    });
    await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, sessionId));
  }
  refreshAll();
}

/**
 * The screen a message acts on. A conversation that made a file (an order read in the chat) acts on
 * that record, unless the side panel sits on another record of the same app.
 */
async function screenOf(sessionId: number, path: string | null) {
  const [last] = await db
    .select({ output: s.messages.output })
    .from(s.messages)
    .where(and(eq(s.messages.sessionId, sessionId), isNotNull(s.messages.output)))
    .orderBy(desc(s.messages.id))
    .limit(1);
  if (!last?.output) return path;
  const { app, record } = last.output;
  return path?.match(new RegExp(`^/apps/${app}/\\d+`)) ? path : `/apps/${app}/${record}/exportar`;
}

/** The file in a chat card, edited by hand: the department applies it to the record and says what changed. */
export async function saveOutput(input: { sessionId: number; app: string; record: string; text: string }) {
  const [session] = await db.select().from(s.sessions).where(eq(s.sessions.id, input.sessionId)).limit(1);
  if (!session) throw new Error("Conversación no encontrada");
  const reply = await editOutput({ app: input.app, record: input.record }, input.text.slice(0, 8000));
  await db.insert(s.messages).values({ sessionId: session.id, author: "agent", ...reply });
  await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
  const [app] = await db.select().from(s.apps).where(eq(s.apps.slug, input.app));
  // "Hecho. Pedido 4591: destino «…»." → "Pedido 4591: destino «…»." in the activity log.
  const changed = reply.body.match(/^Hecho\. (.+?\.)(?: No he cambiado|$)/)?.[1];
  if (changed) await log(app?.name ?? "Obe", `${changed} Editado a mano en el chat.`);
  refreshAll();
}

/** "Revisar datos": correct where the order goes. The export step reads it back. */
export async function updateOrderDestination(orderId: number, address: string) {
  const v = address.trim().slice(0, 80);
  if (!v) return;
  await db.update(s.orders).set({ deliveryAddress: v }).where(eq(s.orders.id, orderId));
  refreshAll();
}

export async function updateOrderLine(lineId: number, designation: string) {
  const v = designation.trim().slice(0, 45);
  if (!v) return;
  await db.update(s.orderLines).set({ designation: v, highlight: false }).where(eq(s.orderLines.id, lineId));
  refreshAll();
}

/** "Subir pedido" and "Buscar anuncios": simulate the agent processing a new document. */
export async function simulateUpload(appSlug: string, fileName: string): Promise<{ href?: string; message: string }> {
  await sleep(1400);

  if (appSlug === "pedidos") {
    const { number, customer } = await readOrder(fileName);
    refreshAll();
    return { href: `/apps/pedidos/${number}`, message: `Pedido ${number} de ${customer.name} leído. Revisa los datos.` };
  }

  await log("Oportunidades", "Búsqueda manual de anuncios sin resultados nuevos.");
  refreshAll();
  return { message: "No hay anuncios nuevos desde la última búsqueda de las 07:30." };
}

/* ───────────────────────── Agents ───────────────────────── */

type AgentPatch = Partial<
  Pick<s.Agent, "instructions" | "skillEnabled" | "visibility" | "helpRule" | "templateEnabled" | "autonomy">
>;

export async function updateAgent(agentId: number, patch: AgentPatch) {
  await db.update(s.agents).set(patch).where(eq(s.agents.id, agentId));
  refreshAll();
}

/* ───────────────────────── Settings ───────────────────────── */

export async function setSetting(key: string, value: string | boolean) {
  await db
    .insert(s.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
  refreshAll();
}

export async function updateConnection(
  id: number,
  patch: Partial<Pick<typeof s.connections.$inferSelect, "connected" | "permission" | "toolEnabled">>,
) {
  await db.update(s.connections).set(patch).where(eq(s.connections.id, id));
  refreshAll();
}

export async function addMemory(body: string) {
  if (body.trim()) await db.insert(s.memories).values({ body: body.trim().slice(0, 200) });
  refreshAll();
}

export async function removeMemory(id: number) {
  await db.delete(s.memories).where(eq(s.memories.id, id));
  refreshAll();
}

export async function addVariable(name: string) {
  const v = name.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 40);
  if (v) await db.insert(s.variables).values({ name: v });
  refreshAll();
}

export async function removeVariable(id: number) {
  await db.delete(s.variables).where(eq(s.variables.id, id));
  refreshAll();
}

export async function addArea(name: string) {
  if (name.trim()) await db.insert(s.areas).values({ name: name.trim().slice(0, 60), owner: "Iñigo Eraña" });
  refreshAll();
}

export async function setAreaOwner(id: number, owner: string) {
  await db.update(s.areas).set({ owner }).where(eq(s.areas.id, id));
  refreshAll();
}

export async function inviteMember(email: string) {
  const e = email.trim().slice(0, 120);
  if (!e) return;
  await db.insert(s.members).values({ name: e, email: e, invited: true });
  refreshAll();
}

export async function setMemberRole(id: number, role: string) {
  await db.update(s.members).set({ role }).where(eq(s.members.id, id));
  refreshAll();
}

export async function resetDemo() {
  await seed(db);
  refreshAll();
}

/* ───────────────────────── Search (⌘K) ───────────────────────── */

export type SearchResult = { kind: string; label: string; href: string };

export async function searchEverything(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  const like = `%${q}%`;
  const [apps, sessions] = await Promise.all([
    db.select().from(s.apps).orderBy(s.apps.sort),
    db
      .select()
      .from(s.sessions)
      .where(q ? ilike(s.sessions.title, like) : undefined)
      .orderBy(desc(s.sessions.updatedAt))
      .limit(5),
  ]);
  const match = (t: string) => t.toLowerCase().includes(q.toLowerCase());

  const results: SearchResult[] = [
    ...(match("Obe") ? [{ kind: "Agente", label: "Obe", href: "/obe" }] : []),
    ...apps
      .filter((a) => a.kind !== "vigia" && match(a.name))
      .map((a) => ({ kind: "App", label: a.name, href: `/apps/${a.slug}` })),
    ...sessions.map((x) => ({ kind: "Conversación", label: x.title, href: `/obe/${x.id}` })),
  ];

  const decisions = await db
    .select()
    .from(s.decisions)
    .where(q ? or(ilike(s.decisions.title, like), ilike(s.decisions.counterparty, like)) : undefined)
    .limit(6);
  results.push(
    ...decisions.map((d) => ({ kind: "Registro", label: `${d.title} / ${d.counterparty}`, href: d.recordHref })),
  );

  if (q.length >= 2) {
    const [orders, tenders] = await Promise.all([
      db
        .select({ number: s.orders.number, customer: s.customers.name })
        .from(s.orders)
        .innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
        .where(or(sql`${s.orders.number}::text like ${like}`, ilike(s.customers.name, like)))
        .orderBy(desc(s.orders.loadedAt))
        .limit(5),
      db
        .select()
        .from(s.tenders)
        .where(or(sql`${s.tenders.code}::text like ${like}`, ilike(s.tenders.title, like), ilike(s.tenders.entity, like)))
        .limit(4),
    ]);
    results.push(
      ...orders.map((o) => ({ kind: "Pedido", label: `#${o.number} / ${o.customer}`, href: `/apps/pedidos/${o.number}` })),
      ...tenders.map((t) => ({ kind: "Licitación", label: `EXP-${t.code} / ${t.title}`, href: `/apps/oportunidades/${t.code}` })),
      ...SECTIONS.filter((x) => match(x.label)).map((x) => ({ kind: "Ajustes", label: x.label, href: `/ajustes/${x.key}` })),
    );
  }

  // De-duplicate by href, keep the first label.
  return [...new Map(results.map((r) => [r.href, r])).values()].slice(0, 14);
}

/* ───────────────────────── Field setters for settings controls ───────────────────────── */

const AGENT_FIELDS = ["instructions", "visibility", "helpRule", "autonomy", "skillEnabled", "templateEnabled"] as const;
type AgentField = (typeof AGENT_FIELDS)[number];

export async function setAgentField(agentId: number, field: AgentField, value: string | boolean) {
  if (!AGENT_FIELDS.includes(field)) throw new Error("Campo no válido");
  await updateAgent(agentId, { [field]: value } as AgentPatch);
}

export async function setConnectionField(id: number, field: "permission" | "toolEnabled", value: string | boolean) {
  if (field !== "permission" && field !== "toolEnabled") throw new Error("Campo no válido");
  await updateConnection(id, { [field]: value });
}
