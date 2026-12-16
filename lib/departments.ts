import "server-only";

import { and, asc, count, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { dateTime, eur, shortDay } from "./format";
import {
  byMention,
  draftFrom,
  editHint,
  handsOff,
  intentOf,
  type Names,
  nextRun,
  parseCommand,
  parseDays,
  parseTime,
  pickRoutine,
  refersToRoutine,
  renamed,
  STATUS_LABEL,
  VIGIA,
  VIGIA_MATCH,
  wantsNew,
} from "./vigia";

/**
 * Obe's departments. Every mini-app is one. Obe files a conversation under the departments it is
 * about (`routesOf`) and answers with each one's knowledge (`replyFrom`). A message about two of
 * them ("el pedido 4581 y el correo que lo pidió") goes to both bots: each answers its part in the
 * same chat, and the conversation is filed in both folders.
 *
 * `path` is the screen the user is on when they write from a mini-app's side panel, so a department
 * can read the record on that screen and change it: the screen refreshes with the change.
 *
 * A document dropped in the chat goes to a department that reads documents (`READERS`): it runs the
 * whole process and shows the file it makes (the order's TXT) in the chat, where it can be edited by
 * hand (`EDITORS`) or by asking.
 *
 * Replies are scripted for the demo; no model is called. A new mini-app adds its department here:
 * a `ROUTES` entry and a reply function in `REPLIES`, plus a reader and an editor when its process
 * starts from a document and ends in a file.
 */

export type Reply = { body: string; linkLabel?: string; linkHref?: string };
type LinkTo = Pick<Reply, "linkLabel" | "linkHref">;
type Ask = { text: string; path: string | null };

export { VIGIA };

/** What each department is about. Words only that department uses: a match files the conversation there. */
const ROUTES: { slug: string; match: RegExp }[] = [
  { slug: "pedidos", match: /\bpedidos?\b|albar[aá]n|\berp\b|\btxt\b|\bdestino|\bl[ií]neas?\b|\b4\d{3}\b/i },
  { slug: "oportunidades", match: /licitaci|pliego|\bofertas?\b|anuncio|oportunidad|\bexp-?\d+|concurso/i },
  { slug: "emails", match: /correos?\b|e-?mails?\b|gmail/i },
  { slug: "reuniones", match: /reuni[oó]n|reuniones|\bactas?\b|\bacuerdos\b/i },
  // Not a mini-app: a message about a routine goes to Vigía (`vigiaReply`), which makes it a Vigía bot.
  { slug: VIGIA, match: VIGIA_MATCH },
];

/** Where a document goes when the message does not say what it is. */
export const DOCUMENTS = "pedidos";

/** Every department a message is about, in `ROUTES` order. */
export const routesOf = (text: string) => ROUTES.filter((r) => r.match.test(text)).map((r) => r.slug);

/** The one department for a message with a document: only one that reads documents. */
export function routeOf(text: string, withFile = false) {
  const slug = routesOf(text)[0] ?? null;
  return withFile && !(slug && slug in READERS) ? DOCUMENTS : slug;
}

/** A conversation's title: the start of its first message. */
export function titleFrom(text: string) {
  const t = text.replace(/^[¿¡\s]+/, "").replace(/[?!.\s]+$/, "");
  const cut = t.length > 48 ? `${t.slice(0, 48).replace(/\s+\S*$/, "")}…` : t;
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}

/** Questions never change data; only statements do ("destino: …", "línea 01: …"). */
const isQuestion = (text: string) => /[?¿]/.test(text);

/** Strip wrapping quotes and a final full stop from a value the user dictated. */
function clean(v: string) {
  let t = v.trim().replace(/[.;]+$/, "").trim();
  const close: Record<string, string> = { "«": "»", '"': '"', "“": "”", "'": "'" };
  if (close[t[0]] && t.length > 1 && t.endsWith(close[t[0]])) t = t.slice(1, -1).trim();
  return t;
}

/**
 * The user answered an open decision by editing the record directly: close it with what they chose
 * and say so in the conversation where Obe asked.
 */
async function closeDecision(decision: s.Decision, resolution: string, recordStatus: () => Promise<unknown>) {
  await db.update(s.decisions).set({ resolution, resolvedAt: new Date() }).where(eq(s.decisions.id, decision.id));
  await recordStatus();
  const [session] = await db.select().from(s.sessions).where(eq(s.sessions.decisionId, decision.id));
  if (session) {
    await db.insert(s.messages).values({
      sessionId: session.id,
      author: "agent",
      kind: "resolution",
      body: `Resuelto desde el chat: «${resolution}».`,
      linkLabel: "Ver registro",
      linkHref: decision.recordHref,
    });
    await db.update(s.sessions).set({ updatedAt: new Date() }).where(eq(s.sessions.id, session.id));
  }
}

/* ───────────────────────── Pedidos ───────────────────────── */

const ORDER_SCREEN = /^\/apps\/pedidos\/(\d+)(\/exportar)?\/?$/;

async function loadOrder(number: number) {
  const [row] = await db
    .select({ order: s.orders, customer: s.customers })
    .from(s.orders)
    .innerJoin(s.customers, eq(s.orders.customerId, s.customers.id))
    .where(eq(s.orders.number, number))
    .limit(1);
  if (!row) return null;
  const [lines, [decision]] = await Promise.all([
    db.select().from(s.orderLines).where(eq(s.orderLines.orderId, row.order.id)).orderBy(asc(s.orderLines.position)),
    db
      .select()
      .from(s.decisions)
      .where(and(eq(s.decisions.recordKind, "order"), eq(s.decisions.recordId, row.order.id)))
      .limit(1),
  ]);
  return { ...row.order, customer: row.customer, lines, decision: decision ?? null };
}

type Order = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

const openDecision = (o: Order, effect: string) =>
  o.decision && !o.decision.resolution && o.decision.effect === effect ? o.decision : null;

/** On the review or export screen of an order: change what the user dictates. */
async function editOrder(o: Order, text: string, onExport: boolean): Promise<Reply | null> {
  if (isQuestion(text)) return null;
  const done = (body: string): Reply =>
    onExport
      ? { body: `${body} El TXT ya lo incluye.` }
      : { body, linkLabel: "Ver el TXT", linkHref: `/apps/pedidos/${o.number}/exportar` };
  const lineAt = (pos: string) => o.lines.find((l) => Number(l.position) === Number(pos));
  const prepared = () => db.update(s.orders).set({ status: "preparado" }).where(eq(s.orders.id, o.id));

  // Units: "línea 01: 30 unidades", or "30 unidades" when the order has one line.
  const units = text.match(/l[ií]nea\s*0*(\d{1,2})\b.*?\b(\d{1,4})\s*(?:unidades|uds?)\b/i) ?? text.match(/()\b(\d{1,4})\s*(?:unidades|uds?)\b/i);
  if (units) {
    const line = units[1] ? lineAt(units[1]) : o.lines.length === 1 ? o.lines[0] : null;
    if (!line) return { body: `¿En qué línea? El pedido ${o.number} tiene ${o.lines.length}.` };
    const n = Number(units[2]);
    await db.update(s.orderLines).set({ units: n }).where(eq(s.orderLines.id, line.id));
    if (o.lines.length === 1 && line.units > 0) {
      const total = ((Number(o.total) / line.units) * n).toFixed(2);
      await db.update(s.orders).set({ total }).where(eq(s.orders.id, o.id));
    }
    return done(`Hecho. La línea ${line.position} del pedido ${o.number} lleva ahora ${n} unidades.`);
  }

  // Designation: "línea 01: Junta 40 mm / Caucho", or "designación: …" when the order has one line.
  const byLine = text.match(/l[ií]nea\s*0*(\d{1,2})\b\s*(?::|=|\s(?:a|por|como)\s)\s*(.+)$/i);
  const single = text.match(/(?:designaci[oó]n|descripci[oó]n|concepto|producto|art[ií]culo)\s*(?::|=|\s(?:a|por|es)\s)\s*(.+)$/i);
  if (byLine || single) {
    const line = byLine ? lineAt(byLine[1]) : o.lines.length === 1 ? o.lines[0] : null;
    if (!line) return { body: `¿En qué línea? El pedido ${o.number} tiene ${o.lines.length}.` };
    const value = clean(byLine ? byLine[2] : single![1]).slice(0, 45);
    if (!value) return null;
    await db.update(s.orderLines).set({ designation: value, highlight: false }).where(eq(s.orderLines.id, line.id));
    const d = openDecision(o, "line_material");
    if (d) await closeDecision(d, [d.optionA, d.optionB].find((x) => value.toLowerCase().includes(x.toLowerCase())) ?? value, prepared);
    return done(`Hecho. La línea ${line.position} del pedido ${o.number} dice ahora «${value}».`);
  }

  // Destination: "destino: Almacén de Zorrotza", "cambia la dirección de entrega a …".
  const dest = text.match(/(?:destino|direcci[oó]n(?:\s+de\s+entrega)?|entr[eé]ga(?:lo)?|env[ií]a(?:lo)?)\s*(?::|=|\s(?:a|por|en|es)\s)\s*(.+)$/i);
  if (dest) {
    const value = clean(dest[1]).slice(0, 80);
    if (!value) return null;
    await db.update(s.orders).set({ deliveryAddress: value, highlightAddress: false }).where(eq(s.orders.id, o.id));
    const d = openDecision(o, "delivery_address");
    if (d) await closeDecision(d, [d.optionA, d.optionB].find((x) => value.toLowerCase().includes(x.toLowerCase())) ?? value, prepared);
    return done(`Hecho. El pedido ${o.number} va ahora a «${value}».`);
  }

  return null;
}

async function describeOrder(o: Order, text: string, onScreen: boolean): Promise<Reply> {
  const open = o.decision && !o.decision.resolution;
  const t = text.toLowerCase();
  const link: LinkTo = onScreen ? {} : { linkLabel: `Abrir pedido ${o.number}`, linkHref: `/apps/pedidos/${o.number}` };
  if (/total|importe|cu[aá]nto|precio/.test(t)) return { body: `El pedido ${o.number} suma ${eur(o.total)}.`, ...link };
  if (/cliente|qui[eé]n/.test(t)) return { body: `Es de ${o.customer.name}, código ${o.customer.code} en el AS/400.`, ...link };
  if (/destino|direcci|d[oó]nde|entrega/.test(t))
    return {
      body: `Va a ${o.deliveryAddress ? `«${o.deliveryAddress}»` : "un destino pendiente de confirmar"}.${open ? " Tengo una pregunta abierta sobre ello." : ""}`,
      ...link,
    };
  if (/l[ií]nea|producto|art[ií]culo|lleva|pide/.test(t))
    return { body: o.lines.map((l) => `${l.position}: ${l.units} ud. de ${l.designation} (${l.reference})`).join(". ") + ".", ...link };
  if (/txt|archivo|export|erp/.test(t))
    return o.status === "preparado"
      ? { body: `El TXT está listo: ${o.lines.length} ${o.lines.length === 1 ? "línea" : "líneas"} y ${eur(o.total)}.`, linkLabel: "Ver el TXT", linkHref: `/apps/pedidos/${o.number}/exportar` }
      : { body: "Antes de exportarlo falta responder la pregunta que tengo sobre este pedido.", ...link };
  const summary = `Pedido ${o.number} de ${o.customer.name}: ${o.lines.length} ${o.lines.length === 1 ? "línea" : "líneas"}, ${eur(o.total)}, ${o.status === "preparado" ? "preparado para el ERP" : o.status === "cancelado" ? "cancelado" : "por revisar"}.`;
  return onScreen
    ? { body: `${summary} Si algo no cuadra, dímelo y lo cambio: por ejemplo «destino: …» o «línea 01: …».` }
    : { body: summary, ...link };
}

async function pedidos({ text, path }: Ask): Promise<Reply> {
  const screen = path?.match(ORDER_SCREEN);
  const number = Number(text.match(/\b(4\d{3})\b/)?.[1] ?? screen?.[1] ?? 0);
  const order = number ? await loadOrder(number) : null;
  const onScreen = !!order && !!screen && Number(screen[1]) === order.number;
  if (order && onScreen) {
    const edited = await editOrder(order, text, !!screen[2]);
    if (edited) return edited;
  }
  if (order) return describeOrder(order, text, onScreen);
  if (number) return { body: `No encuentro el pedido ${number}.`, linkLabel: "Ver el histórico", linkHref: "/apps/pedidos/historico" };

  const t = text.toLowerCase();
  const customers = await db.select().from(s.customers);
  const customer = customers.find((c) => {
    const name = c.name.toLowerCase();
    return t.includes(name) || t.includes(name.split(" ").pop()!);
  });
  if (customer) {
    const orders = await db
      .select({ number: s.orders.number })
      .from(s.orders)
      .where(eq(s.orders.customerId, customer.id))
      .orderBy(desc(s.orders.loadedAt));
    return orders.length
      ? {
          body: `${customer.name} tiene ${orders.length} ${orders.length === 1 ? "pedido" : "pedidos"} en el histórico. El último es el ${orders[0].number}.`,
          linkLabel: `Ver pedido ${orders[0].number}`,
          linkHref: `/apps/pedidos/${orders[0].number}`,
        }
      : { body: `${customer.name} no tiene pedidos en el histórico.` };
  }

  const [[all], [toReview], asked] = await Promise.all([
    db.select({ n: count() }).from(s.orders),
    db.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "por_revisar")),
    db
      .select({ id: s.sessions.id })
      .from(s.sessions)
      .innerJoin(s.decisions, eq(s.sessions.decisionId, s.decisions.id))
      .innerJoin(s.apps, eq(s.decisions.appId, s.apps.id))
      .where(and(eq(s.apps.slug, "pedidos"), isNull(s.decisions.resolution)))
      .orderBy(asc(s.decisions.id))
      .limit(1),
  ]);
  const body = `Hay ${all.n} pedidos: ${all.n - toReview.n} preparados para el ERP y ${toReview.n} por revisar.`;
  return asked.length
    ? { body, linkLabel: "Ver la pregunta pendiente", linkHref: `/obe/${asked[0].id}` }
    : { body, linkLabel: "Subir un pedido", linkHref: "/apps/pedidos" };
}

/** "Subir pedido", or an order dropped in the chat: read it, find the customer in the AS/400, prepare the TXT. */
export async function readOrder(fileName: string) {
  const [{ max }] = await db.select({ max: sql<number>`max(${s.orders.number})` }).from(s.orders);
  const customers = await db.select().from(s.customers);
  const customer = customers[Math.floor(Math.random() * customers.length)];
  const number = Number(max) + 1;
  const units = 5 + Math.floor(Math.random() * 25);
  const [order] = await db
    .insert(s.orders)
    .values({
      number,
      customerId: customer.id,
      loadedAt: new Date(),
      total: `${units * 18}.00`,
      status: "preparado",
      deliveryAddress: customer.defaultAddress,
      documentAddress: customer.defaultAddress,
    })
    .returning();
  await db.insert(s.orderLines).values({
    orderId: order.id,
    position: "01",
    reference: "VA-316",
    concept: "Válvula de acero",
    units,
    designation: "Válvula de acero",
  });
  await db.insert(s.activity).values({ source: "Pedidos", message: `Pedido ${number} leído desde ${fileName}.` });
  return { number, customer };
}

/** "1.274,50", "274.00" or "274 €" as a number. */
const amount = (v: string) =>
  Number(v.replace(/[\s€]/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", "."));

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}` : xs[0]);

/**
 * The order's TXT, edited by hand in the chat: apply what changed to the order, so the review screen,
 * the TXT and the download agree. The number and the date come from the document and stay.
 */
async function editOrderTxt(number: number, text: string): Promise<Reply> {
  const o = await loadOrder(number);
  if (!o) return { body: `No encuentro el pedido ${number}.` };
  const rows = text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const field = (key: string) => {
    const row = rows.find((r) => r.toUpperCase().startsWith(`${key};`));
    return row === undefined ? undefined : row.slice(key.length + 1).trim();
  };
  const done: string[] = [];
  const kept: string[] = [];
  const prepared = () => db.update(s.orders).set({ status: "preparado" }).where(eq(s.orders.id, o.id));
  const settle = async (effect: string, value: string) => {
    const d = openDecision(o, effect);
    if (d) await closeDecision(d, [d.optionA, d.optionB].find((x) => value.toLowerCase().includes(x.toLowerCase())) ?? value, prepared);
  };

  if ((field("PEDIDO") ?? String(o.number)) !== String(o.number)) kept.push("el número de pedido");
  if ((field("FECHA") ?? dateTime(o.loadedAt)) !== dateTime(o.loadedAt)) kept.push("la fecha");

  const client = field("CLIENTE");
  if (client !== undefined) {
    const [code = "", ...rest] = client.split(";").map((x) => x.trim());
    const name = rest.join(";");
    if (code !== o.customer.code || name !== o.customer.name) {
      const all = await db.select().from(s.customers);
      const c =
        (code !== o.customer.code ? all.find((x) => x.code.toLowerCase() === code.toLowerCase()) : undefined) ??
        (name !== o.customer.name ? all.find((x) => x.name.toLowerCase() === name.toLowerCase()) : undefined);
      if (c && c.id !== o.customer.id) {
        await db.update(s.orders).set({ customerId: c.id }).where(eq(s.orders.id, o.id));
        done.push(`cliente ${c.name} (${c.code})`);
      } else if (code !== o.customer.code) kept.push(`el cliente: no encuentro el código «${code}» en el AS/400`);
      else kept.push("el nombre del cliente, que viene del AS/400");
    }
  }

  const dest = field("DESTINO");
  if (dest !== undefined && dest !== (o.deliveryAddress ?? "")) {
    const v = dest.slice(0, 80);
    if (!v) kept.push("el destino, que no puede quedar vacío");
    else {
      await db.update(s.orders).set({ deliveryAddress: v, highlightAddress: false }).where(eq(s.orders.id, o.id));
      await settle("delivery_address", v);
      done.push(`destino «${v}»`);
    }
  }

  // LINEA;posición;referencia;unidades;designación
  const lineRows = rows.filter((r) => /^LINEA;/i.test(r));
  const lines: { pos: string; ref: string; units: number; designation: string }[] = [];
  for (const r of lineRows) {
    const [, pos = "", ref = "", units = "", ...rest] = r.split(";").map((x) => x.trim());
    const n = Number(units);
    const designation = rest.join(";").slice(0, 45);
    if (!/^\d{1,2}$/.test(pos) || !ref || !units || !Number.isInteger(n) || n < 0 || n > 99999 || !designation) {
      kept.push(`la fila «${r.slice(0, 40)}», que no entiendo`);
    } else if (lines.some((l) => Number(l.pos) === Number(pos))) {
      kept.push(`la línea ${pos.padStart(2, "0")} repetida`);
    } else lines.push({ pos: pos.padStart(2, "0"), ref: ref.slice(0, 20), units: n, designation });
  }
  let scaled: number | null = null;
  if (lines.length) {
    for (const l of lines) {
      const line = o.lines.find((x) => Number(x.position) === Number(l.pos));
      if (!line) {
        await db.insert(s.orderLines).values({
          orderId: o.id,
          position: l.pos,
          reference: l.ref,
          concept: l.designation,
          units: l.units,
          designation: l.designation,
        });
        done.push(`línea nueva ${l.pos}`);
        continue;
      }
      const what: string[] = [];
      if (l.units !== line.units) what.push(`${l.units} uds.`);
      if (l.designation !== line.designation) what.push(`«${l.designation}»`);
      if (l.ref !== line.reference) what.push(`referencia ${l.ref}`);
      if (!what.length) continue;
      await db
        .update(s.orderLines)
        .set({
          units: l.units,
          designation: l.designation,
          reference: l.ref,
          highlight: l.designation === line.designation && line.highlight,
        })
        .where(eq(s.orderLines.id, line.id));
      if (l.designation !== line.designation) await settle("line_material", l.designation);
      // One line: the total follows its units, as on the review screen.
      if (l.units !== line.units && o.lines.length === 1 && lines.length === 1 && line.units > 0)
        scaled = (Number(o.total) / line.units) * l.units;
      done.push(`línea ${line.position}: ${what.join(", ")}`);
    }
    for (const line of o.lines) {
      if (lines.some((l) => Number(l.pos) === Number(line.position))) continue;
      await db.delete(s.orderLines).where(eq(s.orderLines.id, line.id));
      done.push(`línea ${line.position} quitada`);
    }
  } else if (!lineRows.length) kept.push("las líneas: el pedido necesita al menos una");

  const total = field("TOTAL");
  const typed = total === undefined ? Number(o.total) : amount(total);
  if (total !== undefined && Math.abs(typed - Number(o.total)) > 0.004) {
    if (Number.isFinite(typed) && typed >= 0) {
      await db.update(s.orders).set({ total: typed.toFixed(2) }).where(eq(s.orders.id, o.id));
      done.push(`total ${eur(typed)}`);
    } else kept.push(`el total «${total}», que no entiendo`);
  } else if (scaled !== null) {
    await db.update(s.orders).set({ total: scaled.toFixed(2) }).where(eq(s.orders.id, o.id));
    done.push(`total ${eur(scaled)}`);
  }

  if (!done.length && !kept.length) return { body: "No veo cambios en el TXT." };
  return {
    body: [done.length && `Hecho. Pedido ${o.number}: ${list(done)}.`, kept.length && `No he cambiado ${list(kept)}.`]
      .filter(Boolean)
      .join(" "),
  };
}

/* ───────────────────────── Oportunidades ───────────────────────── */

const TENDER_SCREEN = /^\/apps\/oportunidades\/(\d+)\/?$/;
const TENDER_STATUS: Record<string, string> = {
  no_gestionada: "Aún no está gestionada.",
  gestionada: "Ya está gestionada.",
  descartada: "Está descartada.",
  ruido: "La marqué como ruido.",
};

async function oportunidades({ text, path }: Ask): Promise<Reply> {
  const screen = path?.match(TENDER_SCREEN);
  const code = Number(text.match(/(?:exp-?|licitaci[oó]n\s*)(\d{3})\b/i)?.[1] ?? screen?.[1] ?? 0);
  const [tender] = code ? await db.select().from(s.tenders).where(eq(s.tenders.code, code)).limit(1) : [];

  if (tender) {
    const onScreen = !!screen && Number(screen[1]) === tender.code;
    const [decision] = await db
      .select()
      .from(s.decisions)
      .where(and(eq(s.decisions.recordKind, "tender"), eq(s.decisions.recordId, tender.id), isNull(s.decisions.resolution)));
    const t = text.toLowerCase();
    if (onScreen && !isQuestion(text)) {
      const status = /descart/.test(t) ? "descartada" : /prepar|borrador|presenta|adelante|seguimos/.test(t) ? "gestionada" : null;
      if (status) {
        const set = () => db.update(s.tenders).set({ status }).where(eq(s.tenders.id, tender.id));
        if (decision) await closeDecision(decision, status === "descartada" ? "Descartar" : decision.optionA, set);
        else await set();
        return { body: status === "descartada" ? `Hecho. He descartado la licitación ${tender.code}.` : `Hecho. Preparo la licitación ${tender.code}.` };
      }
    }
    const link: LinkTo = onScreen ? {} : { linkLabel: `Abrir licitación ${tender.code}`, linkHref: `/apps/oportunidades/${tender.code}` };
    if (/plazo|vence|cu[aá]ndo|fecha/.test(t)) return { body: `Vence el ${shortDay(tender.deadline)}. ${tender.submission}.`, ...link };
    if (/importe|cu[aá]nto|presupuesto/.test(t)) return { body: `El presupuesto es de ${eur(tender.amount)}.`, ...link };
    return {
      body: `EXP-${tender.code}, ${tender.title} para ${tender.entity}: ${eur(tender.amount)}, vence el ${shortDay(tender.deadline)}. ${TENDER_STATUS[tender.status] ?? ""}`.trim(),
      ...link,
    };
  }

  const [[open], asked] = await Promise.all([
    db.select({ n: count() }).from(s.tenders).where(eq(s.tenders.status, "no_gestionada")),
    db
      .select({ id: s.sessions.id })
      .from(s.sessions)
      .innerJoin(s.decisions, eq(s.sessions.decisionId, s.decisions.id))
      .innerJoin(s.apps, eq(s.decisions.appId, s.apps.id))
      .where(and(eq(s.apps.slug, "oportunidades"), isNull(s.decisions.resolution)))
      .orderBy(asc(s.decisions.id))
      .limit(1),
  ]);
  const body = `Hay ${open.n} ${open.n === 1 ? "licitación" : "licitaciones"} sin gestionar.`;
  return asked.length
    ? { body, linkLabel: "Ver la pregunta pendiente", linkHref: `/obe/${asked[0].id}` }
    : { body, linkLabel: "Abrir Oportunidades", linkHref: "/apps/oportunidades" };
}

/* ───────────────────────── Correos ───────────────────────── */

async function emails({ text }: Ask): Promise<Reply> {
  const items = await db.select().from(s.inboxItems).where(eq(s.inboxItems.kind, "email")).orderBy(desc(s.inboxItems.receivedAt));
  if (!items.length) return { body: "No hay correos nuevos." };
  const mail = emailAbout(text, items);
  if (mail)
    return {
      body: `El correo es «${mail.title}», de ${mail.subtitle}, del ${dateTime(mail.receivedAt)}. Dice: «${mail.body}»`,
      linkLabel: "Ver el correo",
      linkHref: `/apps/emails/correo/${mail.id}`,
    };
  const last = items[0];
  return { body: `El último correo es «${last.title}», de ${last.subtitle}. ${last.summary}`, linkLabel: "Ver el correo", linkHref: `/apps/emails/correo/${last.id}` };
}

/** The email a message points at: by order number, then by the sender's company. */
function emailAbout(text: string, items: s.InboxItem[]) {
  const t = text.toLowerCase();
  const words = t.split(/[^\p{L}\d]+/u);
  const number = text.match(/\b4\d{3}\b/)?.[0];
  const company = (m: s.InboxItem) => m.subtitle.split(",").pop()!.trim().toLowerCase();
  // "Nervión" is enough for Bombas Nervión, but "Norte" is two companies: then the full name is needed.
  const last = (m: s.InboxItem) => company(m).split(" ").pop()!;
  return (
    (number && items.find((m) => `${m.title} ${m.body}`.includes(number))) ||
    items.find((m) => t.includes(company(m))) ||
    items.find((m) => words.includes(last(m)) && items.filter((x) => last(x) === last(m)).length === 1) ||
    null
  );
}

/* ───────────────────────── Reuniones ───────────────────────── */

async function reuniones(): Promise<Reply> {
  const [last] = await db.select().from(s.inboxItems).where(eq(s.inboxItems.kind, "meeting")).orderBy(desc(s.inboxItems.receivedAt)).limit(1);
  if (!last) return { body: "No hay reuniones recientes." };
  return {
    body: `En «${last.title}»: ${last.summary}${last.nextStep ? ` Próximo paso: ${last.nextStep}` : ""}`,
    linkLabel: "Ver la reunión",
    linkHref: `/apps/reuniones/${last.id}`,
  };
}

/* ───────────────────────── General ───────────────────────── */

async function general({ text }: Ask): Promise<Reply> {
  if (/pendiente|decisi|tengo|resumen|hoy/i.test(text)) {
    const rows = await db
      .select({ sessionId: s.sessions.id, app: s.apps.name })
      .from(s.decisions)
      .innerJoin(s.apps, eq(s.decisions.appId, s.apps.id))
      .leftJoin(s.sessions, eq(s.sessions.decisionId, s.decisions.id))
      .where(isNull(s.decisions.resolution))
      .orderBy(asc(s.decisions.id));
    if (!rows.length) return { body: "Está todo al día. No tengo preguntas pendientes contigo." };
    const per = new Map<string, number>();
    for (const r of rows) per.set(r.app, (per.get(r.app) ?? 0) + 1);
    const parts = [...per].map(([app, n]) => `${n} en ${app}`);
    return { body: `Tienes ${rows.length} decisiones pendientes: ${parts.join(" y ")}.`, linkLabel: "Ver la primera", linkHref: `/obe/${rows[0].sessionId}` };
  }
  return {
    body: "Puedo ayudarte con los pedidos, las licitaciones, los correos, las reuniones y tus rutinas. En cuanto me digas de qué va, archivo la conversación en su carpeta.",
  };
}

const REPLIES: Record<string, (ask: Ask) => Promise<Reply>> = { pedidos, oportunidades, emails, reuniones };

/* ───────────────────────── Vigía: routines set up in the chat ───────────────────────── */

const CARD = (bot: s.App): s.MessageOutput => ({ app: VIGIA, record: String(bot.id) });
const schedule = (bot: s.App) => `${bot.routineDays} · ${bot.routineTime}`;

/** The routine a conversation is about: the Vigía bot on its latest routine card. */
async function routineOf(sessionId: number) {
  const cards = await db
    .select({ output: s.messages.output })
    .from(s.messages)
    .where(and(eq(s.messages.sessionId, sessionId), sql`${s.messages.output}->>'app' = ${VIGIA}`))
    .orderBy(desc(s.messages.id))
    .limit(1);
  const id = Number(cards[0]?.output?.record);
  if (!id) return null;
  const [bot] = await db.select().from(s.apps).where(eq(s.apps.id, id));
  return bot ?? null;
}

/** The routines that can still change: drafts, active and paused ones. */
const liveRoutines = () =>
  db
    .select()
    .from(s.apps)
    .where(and(eq(s.apps.kind, VIGIA), sql`${s.apps.routineStatus} in ('borrador', 'activa', 'pausada')`))
    .orderBy(asc(s.apps.sort), asc(s.apps.id));

/** Department names by slug, so a client's own department names its routines. */
async function departmentNames(): Promise<Names> {
  const apps = await db.select({ slug: s.apps.slug, name: s.apps.name, kind: s.apps.kind }).from(s.apps);
  return Object.fromEntries(apps.filter((a) => a.kind !== VIGIA).map((a) => [a.slug, a.name]));
}

/**
 * Vigía's answer. A conversation with no routine yet, or "nueva / otra rutina", gets a draft routine
 * (a new Vigía bot) with its card; otherwise the message changes the routine it is about: its hour,
 * its days, who it hands work to, or its state. A command outside the routine's conversation ("pausa
 * la rutina del correo") acts on the routine it names, or asks which. Questions never change
 * anything. `bot` is the routine the answer is about.
 */
export async function vigiaReply({ sessionId, text }: { sessionId: number; text: string }): Promise<{
  reply: Reply;
  output: s.MessageOutput | null;
  bot: s.App | null;
}> {
  const current = await routineOf(sessionId);
  const fresh = wantsNew(text);
  const command = parseCommand(text);
  const depts = byMention(text, ROUTES.filter((r) => r.slug !== VIGIA));
  const names = await departmentNames();

  let target = current;
  const live = await liveRoutines();
  if (refersToRoutine(text, live.map((b) => b.name))) {
    const named = pickRoutine(text, live, depts);
    if (named.length === 1) target = named[0];
    else if (!current || (named.length && !named.some((b) => b.id === current.id))) {
      const options = (named.length ? named : live).map((b) => `«${b.name}»`);
      const body = options.length
        ? `¿Qué rutina? ${options.join(", ")}. Dímela por su nombre, o escríbelo en su conversación de la carpeta Vigía.`
        : "No tienes ninguna rutina. Dime qué quieres que haga y cuándo, y la preparo.";
      return { reply: { body }, output: null, bot: null };
    }
  }
  // A routine the conversation was not about yet: its card makes the conversation about it.
  const other = (bot: s.App) => bot.id !== current?.id;

  if (intentOf(text) === "question" && !fresh) {
    if (target) {
      const state = STATUS_LABEL[target.routineStatus ?? "activa"];
      const hint = editHint(text);
      const ask = hint ? ` Las preguntas no la cambian: escribe «${hint}» y lo hago.` : "";
      return {
        reply: { body: `«${target.name}» · ${state}: ${schedule(target)}. ${target.description}${ask}` },
        output: other(target) ? CARD(target) : null,
        bot: target,
      };
    }
    const all = await db
      .select()
      .from(s.apps)
      .where(and(eq(s.apps.kind, VIGIA), sql`${s.apps.routineStatus} in ('activa', 'pausada')`))
      .orderBy(asc(s.apps.sort), asc(s.apps.id));
    if (!all.length) return { reply: { body: "No tienes ninguna rutina. Dime qué quieres que haga y cuándo, y la preparo." }, output: null, bot: null };
    const paused = all.filter((b) => b.routineStatus === "pausada").length;
    const list = all.map((b) => `${b.name} (${schedule(b)})`);
    return {
      reply: { body: `Tienes ${all.length} rutinas: ${list.join(", ")}.${paused ? ` ${paused} en pausa.` : ""}` },
      output: null,
      bot: null,
    };
  }

  if (fresh || !target) {
    const d = draftFrom(text, depts, names);
    const [bot] = await db
      .insert(s.apps)
      .values({
        slug: `vigia-${Date.now().toString(36)}`,
        name: d.name,
        kind: VIGIA,
        description: d.description,
        routineTime: d.time,
        routineDays: d.days,
        routineStatus: "borrador",
        wakes: depts,
        screenshot: "",
        sort: 100,
      })
      .returning();
    const hour = d.timeDefaulted ? " No me has dicho la hora: la he puesto a las 08:00." : "";
    return {
      reply: {
        body: `Esta es la rutina que propongo. Pulsa «Crear rutina» para ponerla en marcha; la hora, los días, pausarla o borrarla se cambian escribiéndome aquí.${hour}`,
      },
      output: CARD(bot),
      bot,
    };
  }

  const routine = target;
  const status = routine.routineStatus ?? "activa";
  if (status === "borrada") {
    return { reply: { body: `«${routine.name}» está borrada. Pídeme una nueva y la preparo.` }, output: null, bot: routine };
  }
  const set = (patch: Partial<s.App>) => db.update(s.apps).set(patch).where(eq(s.apps.id, routine.id)).returning();
  if (command === "pausar") {
    const [bot] = await set({ routineStatus: "pausada" });
    return { reply: { body: `«${bot.name}» en pausa. Escribe «reanuda» cuando quieras que vuelva.` }, output: CARD(bot), bot };
  }
  if (command === "reanudar") {
    const [bot] = await set({ routineStatus: "activa" });
    const next = nextRun(bot.routineTime ?? "", bot.routineDays ?? "", new Date());
    return { reply: { body: `«${bot.name}» en marcha otra vez.${next ? ` Próxima vez: ${next}.` : ""}` }, output: CARD(bot), bot };
  }
  if (command === "borrar") {
    const [bot] = await set({ routineStatus: "borrada" });
    return { reply: { body: `He borrado la rutina «${bot.name}». La conversación se queda aquí.` }, output: CARD(bot), bot };
  }
  const time = parseTime(text);
  const days = parseDays(text);
  const handOff = handsOff(text);
  const added = handOff ? depts.filter((d) => !routine.wakes.includes(d)) : [];
  const bots = (slugs: string[]) => slugs.map((d) => `Obe · ${names[d] ?? d}`).join(" y ");
  if (time || days || added.length) {
    // "Correo de las 07:00" moved to 08:00 is renamed, and so is its conversation.
    const wakes = [...routine.wakes, ...added];
    const before = { wakes: routine.wakes, time: routine.routineTime ?? "" };
    const name = renamed(routine.name, before, { wakes, time: time ?? before.time }, names);
    const [bot] = await set({
      ...(time && { routineTime: time }),
      ...(days && { routineDays: days }),
      ...(added.length ? { wakes } : {}),
      ...(name && { name }),
    });
    if (name) await db.update(s.sessions).set({ title: name }).where(and(eq(s.sessions.appId, bot.id), eq(s.sessions.title, routine.name)));
    const changes = [
      (time || days) && `ahora se ejecuta ${bot.routineDays?.toLowerCase()} a las ${bot.routineTime}`,
      added.length && `también le pasa el trabajo a ${bots(added)}`,
    ].filter(Boolean);
    const draft = status === "borrador" ? " Pulsa «Crear rutina» cuando esté bien." : "";
    return { reply: { body: `Hecho: ${changes.join(" y ")}.${draft}` }, output: CARD(bot), bot };
  }
  if (handOff && depts.length) {
    return { reply: { body: `Ya le pasa el trabajo a ${bots(depts)}.` }, output: null, bot: routine };
  }
  return {
    reply: {
      body: "Puedo cambiar la hora («a las 8»), los días («de lunes a viernes»), a quién pasa el trabajo («pásaselo también a Pedidos»), pausarla, reanudarla o borrarla.",
    },
    output: null,
    bot: routine,
  };
}

/* ───────────────────────── Documents in the chat ───────────────────────── */

type Read = { title: string; output: s.MessageOutput; reply: Reply };

/** Departments that read a document dropped in the chat, run their process and hand back the file. */
const READERS: Record<string, (fileName: string) => Promise<Read>> = {
  pedidos: async (fileName) => {
    const { number, customer } = await readOrder(fileName);
    return {
      title: `Pedido ${number} · ${customer.name}`,
      output: { app: "pedidos", record: String(number) },
      reply: {
        body: `He leído el pedido ${number} de ${customer.name} y lo he cruzado con el AS/400 (cliente ${customer.code}). Este es el TXT para el ERP: cámbialo aquí mismo si algo no cuadra.`,
      },
    };
  },
};

/** Departments whose file can be edited by hand in the chat. */
const EDITORS: Record<string, (record: string, text: string) => Promise<Reply>> = {
  pedidos: (record, text) => editOrderTxt(Number(record), text),
};

export async function readDocument(department: string | null, fileName: string) {
  const read = READERS[department ?? ""];
  return read ? read(fileName) : null;
}

export async function editOutput({ app, record }: s.MessageOutput, text: string): Promise<Reply> {
  const edit = EDITORS[app];
  return edit ? edit(record, text) : { body: "Este archivo no se edita desde el chat." };
}

/** Obe's answer, from the department the conversation is filed in (or General). */
export const replyFrom = (department: string | null, ask: Ask) => (REPLIES[department ?? ""] ?? general)(ask);
