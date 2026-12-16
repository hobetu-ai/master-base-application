# Building it, file by file

At each step, copy the matching Pedidos file and adapt it. The examples build a Facturas
department that reads supplier invoices arriving by email and writes them to the client's ERP.

## The steps

1. **Data** (`db/schema.ts`, `db/seed-data.ts`):
   - The record tables.
   - An `apps` row: `slug`, `name`, `kind` (`"proceso"`, or `"sistema"` for a bot that owns a
     system), `pinned: true` for a process the client uses every day, and a `screenshot` that
     exists in `public/shots/`.
   - Its routines as Vigía bots: an `apps` row with `kind: "vigia"`, `routineDays`, `routineTime`,
     `routineStatus: "activa"`, `wakes: ["<slug>"]` and what it does in `description`, plus its
     conversation (the request, the card as `output: { app: "vigia", record }`, "Hecho: la rutina
     está en marcha.", and its last run at `lastRun()`). Copy the five in the seed.
   - The department's cases for Inicio. See "Decisions on Inicio" below.
   - A session in the department's folder holding Obe's daily briefing (`kind: "briefing"`, with a link).

   Then run `npm run db:push` and `npm run db:seed`.
2. **Navigation** (`lib/app-nav.ts`): the three entries, with Inicio matching every process
   screen, and the step names.

   ```ts
   facturas: [
     { href: "/apps/facturas", label: "Inicio", icon: "start",
       match: ["/apps/facturas", "/apps/facturas/:n", "/apps/facturas/:n/exportar"] },
     { href: "/apps/facturas/historico", label: "Histórico", icon: "history" },
     { href: "/apps/facturas/ajustes", label: "Ajustes", icon: "settings" },
   ],
   // …
   export const INVOICE_STEPS = ["Subir factura", "Revisar datos", "Exportar CSV"] as const;
   ```

3. **Layout** (`app/(main)/apps/<slug>/layout.tsx`): `<AppFrame slug="<slug>">{children}</AppFrame>`.
4. **Step 1, input** (`page.tsx`):
   - `PageHead` plus `Dropzone`. `label` is the CTA; `title`, `hint` and `reading` are the texts
     inside the drop area.
   - Write the reader (`readInvoice(fileName)`, next to `readOrder` in `lib/departments.ts`).
   - Call it from the department's branch of `simulateUpload` in `lib/actions.ts`, which returns
     the step 2 URL. The chat uses the same reader.
5. **Step 2, review** (`[id]/page.tsx`):
   - The document `Viewer` beside the extracted data (`.two`).
   - A pencil (`ModalTrigger` + `PromptForm`) on every editable value.
   - `DecisionPrompt thread={false}` when Obe has a question.
   - `ActionBar back="/apps/<slug>"` with "Confirmar datos": a `Link` to step 3, or a disabled
     button plus `note` while a decision is open.
6. **Step 3, output** (`[id]/exportar/page.tsx`):
   - The output, previewed from the database.
   - `ActionBar back` to step 2.
   - `ExportButton label="Descargar CSV"`, or a disabled button plus `note` when it is not ready
     (pending or cancelled).
   - The download is a route handler in `app/api/<slug>/[id]/route.ts`, built with the same
     function. It answers 409 when the record is not ready.
7. **Histórico** (`historico/page.tsx`): `PageHead` plus `DataTable`. Filters go inside the table;
   each row opens step 2.
8. **Ajustes** (`ajustes/page.tsx`): `AppSettings slug="<slug>"`, with the department's rows in
   its `MASTER`.
9. **Obe's department** (`lib/departments.ts`):
   - A `ROUTES` entry and a reply function in `REPLIES`.
   - When the process starts from a document: a `READERS` entry, an `EDITORS` entry and an
     `outputCard` case (`lib/data.ts`).
10. **Wiring**:
    - Every edit is a server action in `lib/actions.ts` ending with `revalidatePath("/", "layout")`.
    - ⌘K results come from `searchEverything`.
    - Each new kind of case needs its effect in `resolveDecision`.
    - Inicio needs no code: it lists every open decision that has a conversation.

## Obe for a department

The department's reply function gets `{ text, path }`, where `path` is the screen the panel sits on.

```ts
const INVOICE_SCREEN = /^\/apps\/facturas\/(\d+)(\/exportar)?\/?$/;

async function facturas({ text, path }: Ask): Promise<Reply> {
  const screen = path?.match(INVOICE_SCREEN);
  const invoice = screen ? await loadInvoice(Number(screen[1])) : null;
  if (invoice && !isQuestion(text)) {
    // Statements change the record: "total: 1.200", "proveedor: Aceros del Sur".
    const edited = await editInvoice(invoice, text, !!screen![2]);
    if (edited) return edited; // "Hecho. … El CSV ya lo incluye." The screen refreshes itself.
  }
  if (invoice) return describeInvoice(invoice, text); // answers about what is on screen
  return overview(); // counts, and a link to the pending decision's conversation
}
```

- Questions never edit. Only statements with a value ("campo: valor", "cambia X a Y") do.
- An edit that answers an open decision closes it (`closeDecision`), as setting a destination does
  in Pedidos.
- Replies are short, confirm what changed, and link to the next screen when it is not the current one.

### Routing, and several departments in one conversation

```ts
const ROUTES = [
  // …
  { slug: "facturas", match: /\bfacturas?\b|\biva\b|\babono\b/i }, // words only Facturas uses
];
```

`routesOf(text)` returns every department a message is about. `sendMessage` files the
conversation in each of them: `sessions.appId` holds the first, `sessions.alsoIn` the rest. A
route note says where it was filed. When a message names two departments, each bot answers its
own part in a message labelled with its name (`messages.department`).

Avoid words that also occur in ordinary speech. "Acuerdo" is the example: "de acuerdo" would file
every chat in Reuniones. "Cliente" is another: every department talks about customers, so Pedidos
routes on "pedido", its numbers and its file types, not on "cliente".

When two departments share a noun, route each on what only it uses:

```ts
{ slug: "pedidos", match: /\bpedidos?\b(?! de compra)|\b4\d{3}\b/i },   // customer orders, 4xxx
{ slug: "compras", match: /pedidos? de compra|\boc-\d+|\bproveedor(es)?\b/i }, // purchase orders, OC-…
```

A message that has only the shared noun ("¿y el pedido?") matches nothing new, so it stays in
the folders the conversation is already in.

## Decisions on Inicio

Inicio lists every open decision with a conversation, newest first. A case is one decision plus
its conversation. Seed each one like this:

```ts
// db/seed-data.ts: the email it came in by, then the decision
const [mailAceros] = await db.insert(s.inboxItems).values([{
  kind: "email", title: "Factura 219", subtitle: "Ane Goiri, Aceros del Sur",
  body: "Adjuntamos la factura 219 de noviembre.", summary: "…", receivedAt: at(0, "07:40"),
}]).returning();

const [d] = await db.insert(s.decisions).values({
  appId: appFacturas.id,
  recordKind: "invoice", recordId: invoice.id, recordHref: "/apps/facturas/219",
  effect: "invoice_po",                 // handled in resolveDecision
  title: "Factura 219 de Aceros del Sur", // the conversation's title in the folders
  // The bold line on Inicio: what happened and what to do, naming who.
  question: "Aceros del Sur factura 1.200 € sin número de pedido. Elige a qué pedido la cargas.",
  context: "La factura 219 no trae número de pedido. Aceros del Sur tiene dos pedidos abiertos que suman ese importe. ¿A cuál la cargo?",
  optionA: "Pedido 7712", optionB: "Pedido 7720",
  counterparty: "Aceros del Sur", amountLabel: "1.200,00 €",
  followUp: "El pedido 7712 es de las mismas barras y del mismo mes.",
  payload: {
    mail: mailAceros.id,
    triage: "Es una factura de proveedor", // how the Correos bot sorted it
    system: "SAP",                          // the pill after the process bot; signs the confirmation
    doneA: "Hecho. La factura 219 queda cargada al pedido 7712 en SAP.",
    doneB: "Hecho. La factura 219 queda cargada al pedido 7720 en SAP.",
  },
  createdAt: at(0, "07:41"),
}).returning();

// Its conversation: filed in the department and in Correos, opening with the hand-off.
const [session] = await db.insert(s.sessions).values({
  appId: appFacturas.id, alsoIn: [appEmails.id], title: d.title, decisionId: d.id,
  createdAt: d.createdAt, updatedAt: d.createdAt,
}).returning();
await db.insert(s.messages).values([
  { sessionId: session.id, author: "agent", department: "Correos",
    body: "Ha llegado un correo de Ane Goiri (Aceros del Sur): «Factura 219». Es una factura de proveedor: se la paso a Facturas.",
    linkLabel: "Ver el correo", linkHref: `/apps/emails/correo/${mailAceros.id}`, createdAt: d.createdAt },
  { sessionId: session.id, author: "agent", department: "Facturas", body: d.context, createdAt: d.createdAt },
]);
```

- **Effects** (`resolveDecision` in `lib/actions.ts`): add a `case` for each new kind of case,
  writing what the chosen option means. The confirmation uses `doneA`/`doneB`; `{code}` and
  `{order}` are filled in when the effect creates a customer or an order.
  - The system bot signs the confirmation when the option writes there.
  - The Correos bot signs a reply that is sent.
- **Missing information**:
  - `effect: "reply"`, `optionA: "Enviar respuesta"`, `optionB: "No responder"`, and
    `payload: { to, subject, body }` with the draft.
  - The conversation shows the draft under the department's message, editable, instead of the
    two options.
- **Two options otherwise.** The first is Obe's suggestion. Each says what happens ("Aplicar el
  cambio", "Dar de alta"), never "Sí"/"No".
- **The pills** come from the session's departments plus `payload.system`. `getPending` orders
  them: the system bots in `alsoIn` (Correos, Reuniones), the decision's own department, the
  other process bots in `alsoIn`, then `payload.system`. Nothing to add on Inicio.
- **A system bot without screens** (SAP, AS/400, Synergy) exists only as `payload.system`. Ajustes
  lists it under "Bots de sistema" automatically (`getSystems`).

### Cases that start from a meeting or a date

A case from a meeting is seeded like one from an email. Its source is a `kind: "meeting"` entry,
the Reuniones bot hands it over, and the conversation is also filed in Reuniones:

```ts
const [meetingPuerto] = await db.insert(s.inboxItems).values({
  kind: "meeting", title: "Seguimiento con Puerto del Norte", subtitle: "Comercial",
  body: "…", summary: "Se acordó enviar la oferta revisada antes del viernes.",
  nextStep: "Enviar la oferta revisada.", receivedAt: at(-1, "12:00"),
}).returning();
// decision: recordKind "meeting", recordHref `/apps/reuniones/${meetingPuerto.id}`
//   question: "En la reunión con Puerto del Norte se acordó enviar la oferta revisada el viernes. Confirma el precio."
// session:  alsoIn: [appReuniones.id]
// first message, department "Reuniones":
//   "En la reunión con Puerto del Norte se acordó enviar la oferta revisada: se lo paso a Oportunidades."
//   linkLabel "Ver la reunión", linkHref `/apps/reuniones/${meetingPuerto.id}`
```

A case that opens on a date ("cuando toque": a renewal, a delivery date, the end of a month) has
no hand-off. A Vigía bot wakes the process bot at its hour, so the session has no `alsoIn` and
its first message is the department's: "Hoy vence la oferta OF-26-0398 de Lantegi. ¿La renuevo
con los precios de este año?". The pills are the process bot and, if the answer is written
somewhere, the system.

### Writing to a system

When an option writes to a system without screens (AS/400, Synergy, SAP):
- set `payload.system` to its name, which adds its pill and its row in Ajustes;
- write `doneA`/`doneB` as that system's confirmation: "Hecho. El pedido 4581 queda con 36 tubos en el AS/400.";
- in `resolveDecision`, write the change to the demo's tables (the order, the customer). The
  system bot signs the message, so the client sees Obe acting in their system.

## Documents in the chat

A document dropped in Obe's chat (with the clip, by dragging it anywhere on the conversation, or as
a pasted screenshot) goes to a department that reads documents. `routeOf(text, true)` picks it,
falling back to `DOCUMENTS` when the message says nothing.

1. The department runs its whole process and answers with the output as a card in the chat: the
   file itself, editable in place.
2. While the card has unsaved changes, "Guardar cambios" replaces the download.
3. Saving hands the text to the department's editor, which applies it to the record.
4. From then on the conversation acts on that record, so "proveedor: …" in the chat changes it too.

```ts
// lib/departments.ts
const READERS = {
  facturas: async (fileName) => {
    const inv = await readInvoice(fileName); // the same reader as the mini-app's drop zone
    return {
      title: `Factura ${inv.number} · ${inv.supplier}`, // names the conversation
      output: { app: "facturas", record: String(inv.register) },
      reply: { body: `He leído la factura ${inv.number} de ${inv.supplier}. Este es el CSV para contabilidad: cámbialo aquí mismo si algo no cuadra.` },
    };
  },
};
const EDITORS = { facturas: (record, text) => editInvoiceCsv(Number(record), text) };

// lib/data.ts, in outputCard: the card is built from the database on every render
case "facturas": {
  const i = await getInvoice(Number(record));
  if (!i) return null;
  return {
    app, record, appName: "Facturas",
    fileName: `factura-${i.register}.csv`, title: `${i.supplier} · ${eur(i.total)}`,
    text: invoiceCsv(i), download: `/api/facturas/${i.register}`, label: "Descargar CSV",
    open: `/apps/facturas/${i.register}`,
    note: i.status === "por_revisar" ? "Obe tiene una pregunta pendiente sobre esta factura." : null,
  };
}
```

- The editor parses the file back into the record; `editOrderTxt` is the model.
  - It applies what changed and keeps what comes from the document (number, date).
  - It says both in one reply: "Hecho. Factura 219: total 1.200,00 €. No he cambiado la fecha."
- An edit in the card that answers an open decision closes it, as an edit by chat does.

## Full screen

Every screen fills the window. In `app/globals.css`, the screen's main block grows:

```css
.desk > .drop.big, .desk > .two, .desk > .txtfile, .desk > .sheetbox, .desk > .mailgrid { flex: 1; }
```

- Add each new kind of main block to that list.
- Inicio's rows share the height (`.todos .line { flex: 1 1 0 }`), so six cases fill a 900px window.
- Check at a short window (1440×700) as well as a tall one.

## Sharp edges of the base app

- **Cache Components.**
  - Every database read goes through `lib/data.ts` and renders inside a `<Suspense>` within the page.
  - Client components that use `usePathname()` on dynamic routes also need `<Suspense>`.
- **Next keeps visited screens alive, hidden.** Client state survives leaving a screen, so reset
  transient state in an effect cleanup, as `Dropzone` does. Otherwise the mini-app's Inicio still
  shows "Leyendo…" after an export.
- **Optimistic messages.** The temporary id comes with the message (a counter), never from
  `Date.now()` inside the reducer. Two messages in flight would share a key.
- **Stale route types.** After moving or deleting routes, run `npx next typegen` before `tsc`.
  Add a redirect in `next.config.ts` for any route that moved.
- **Schema changes.**
  - `npm run db:push` uses `--force`: removed tables and columns are dropped without asking.
  - Renamed columns still prompt and fail without a terminal. On a disposable database, drop
    and recreate the schema, then push.
  - Never reseed or drop a database the user is demoing from without asking.
- **Seed dates.** Use `at(dayOffset, "HH:MM")`. Before 9:00 it shifts "today" to yesterday, so
  nothing is dated in the future and new messages sort after the seeded ones.
- **One database per demo.** Each demo has its own compose project, container, port and database
  name (`nueva-demo.sh` sets them). Never point two demos at the same container.
