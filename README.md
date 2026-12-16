# obe. base app

The base template for obe. demos, built from Iñigo's visual mockup (`obe-visual-v3.html`).
It is a Next.js app on Postgres: every click reads from or writes to the database, so a demo
behaves like a live product. The interface is in Spanish, like the mockup.

Client demos start as a copy of this app, made with `base_plat/nueva-demo.sh`. To add a mini-app,
follow the skill in `.claude/skills/building-mini-apps/` (Claude Code loads it in this folder).

## Run it

You need Node 20 or later and Docker.

```bash
npm install
npm run setup   # creates .env.local, starts Postgres, applies the schema, loads the demo data
npm run dev     # http://localhost:3220
```

Postgres runs in Docker (`obe-base-db`) on `127.0.0.1:55440`; the app runs on port 3220. A demo
made from this template gets its own container, database and ports, so demos never share data.

To start over, open **Cuenta → Restablecer demo** in the sidebar, or run `npm run db:seed`.
Seed dates are relative to the moment you seed, so reseeding also moves "today" to today.

A database made before Vigía (routines were settings on each department) needs two old columns
dropped first, because `db:push` stops to ask about renaming them and cannot ask outside a terminal:

```bash
docker exec obe-base-db psql -U obe -d obe_base -c 'alter table apps drop column routine_name, drop column routine_paused'
npm run db:push && npm run db:seed
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3220 |
| `npm run build` / `npm start` | Production build and server |
| `npm run setup` | `.env.local` + `db:up` + `db:push` + `db:seed` |
| `npm run db:up` / `db:down` | Start or stop the Postgres container |
| `npm run db:push` | Apply `db/schema.ts` to the database |
| `npm run db:seed` | Wipe the tables and load the demo data |
| `npm run db:studio` | Browse the data in Drizzle Studio |

## One agent: Obe

There is a single agent, **Obe**. Each mini-app is a department behind it, with its own bot. Bots
come in three kinds:

- **Process bots** run a piece of work: Pedidos, Oportunidades.
- **System bots** own a system the work goes through: Correos (the mailbox), Reuniones (the
  meetings), and the AS/400 and Synergy, which have no screens and show up on the decisions they
  write to (`payload.system`).
- **Vigía bots** are your automations: each routine is its own Vigía bot, the trigger that sets the
  other bots working when nobody is behind them (Lectura del correo at 07:00 hands the night's
  mail to Correos). They have no screens and never appear in Ajustes: you create and change them
  by writing to Obe.

`apps.kind` says which kind a bot is (`proceso`, `sistema`, `vigia`).

- **Obe** (sidebar → Obe, `/obe`) works like a chat app: conversations on the left, in one folder
  per department, a **Vigía** folder for routines, and General. Start a conversation and Obe files
  it in the department it is about, then answers as that department ("Obe · Pedidos"). A General
  conversation is filed as soon as it becomes about a department.
- When Obe needs a decision, it opens a conversation in that department's folder with the options.
  Answering there, or on the record itself, updates the record and the badges.
- **Inside a mini-app**, the bubble at the top right opens Obe beside the screen instead of leaving
  it. Drag the divider to resize it (the screen reflows to the width that is left; the width is
  remembered). Obe knows which screen you are on: on an order's review or export step, "destino: …"
  or "línea 01: …" changes the order and the TXT updates straight away.
- **Documents in the chat.** Drop a file anywhere on a conversation, attach it with the clip, or
  paste a screenshot. Obe hands it to Pedidos, which reads the order, finds the customer in the
  AS/400 and answers with the order's TXT in the chat. The TXT is editable in place: "Guardar
  cambios" applies the edit to the order (the number and the date stay), and "Descargar TXT"
  downloads it. The conversation keeps acting on that order, so "destino: …" works there too.

Replies are scripted in `lib/departments.ts`; no model is called.

### Vigía: routines in the chat

- Write to Obe "Cada lunes a las 9 busca licitaciones nuevas y avísame" (or "hazme una rutina…",
  "¿me creas una rutina…?"). Obe · Vigía answers with the routine's card: when, what it does and
  the bots it hands work to. **Crear rutina** puts it to work, and the conversation is filed in the
  **Vigía** folder. Made from a mini-app's Obe panel, the routine is filed in that conversation too.
- In that conversation, "a las 10", "a las ocho y media", "de lunes a viernes", "pásaselo también a
  Pedidos", "pausa", "reanuda" or "bórrala" change it, and "otra rutina…" starts a new one.
  Questions never change it ("¿la pones a las 8?" says what to write instead). The card always
  shows the routine as it is now.
- Anywhere else, name the routine: "pausa la lectura del correo". If the message fits several
  ("pausa la rutina del correo"), Obe asks which.
- A question about a department's work stays with the department, even with a routine word in it
  ("¿Cuántos pedidos entran cada día?"), and so does "avísame" with no schedule ("Avísame cuando
  salga el pedido 4581").
- The base app comes with five: Lectura del correo, Búsqueda de licitaciones, Revisión de pedidos,
  Resumen de reuniones and Revisar mis pendientes, each with its last run.
- The scripted understanding of a routine (where a message goes, hour, days, commands, hand-offs,
  name) is in `lib/vigia.ts`, with its tests (`npm test`).

## Navigation

All navigation is in the left sidebar; the only other control is Obe's bubble (top right). The
sidebar groups fold from their header, and the browser remembers which ones are folded.

Every mini-app has the same three entries in the sidebar (`lib/app-nav.ts`):

- **Inicio**: the process, one step and one call to action per screen, at the bottom right next
  to **Atrás**. For Pedidos:
  1. **Subir pedido**: one drop area.
  2. **Revisar datos**: the PDF next to what was extracted. Correct lines and the destination, and
     answer Obe's question if it has one, then **Confirmar datos**.
  3. **Exportar TXT**: the ERP file and **Descargar TXT**. Downloading takes you back to step 1.
     **Atrás** returns to the review; whatever you change there is in the TXT.
- **Histórico**: the table of everything produced. A row opens its review.
- **Ajustes**: the app's context (master data).

Screens have no tabs, breadcrumbs or explanatory text under their titles, and fill the width and
height of the window.

## What you can do

- **Inicio** (home): only what needs your decision, as the whole page. Obe read last night's
  emails and left six cases, all different: an order with two possible addresses, one missing
  information, a change, a cancellation, a new customer, and a request for quote already
  registered. The bold line says what happened and what to do; the pills under it are the bots
  working on it, in order: Correos read the email, Pedidos or Oportunidades did the work, the
  AS/400 or Synergy is where the answer is written. Each row
  opens the conversation where Obe asks; a missing-information email comes with a draft reply you
  edit and send there. The bar above Ajustes is the week's usage against the allowance
  (`WEEKLY_ALLOWANCE` in `lib/data.ts`).
- **Obe**: conversations filed by department, decisions with their options, and a new conversation.
  A message about two departments goes to both bots, each answers its part, and the conversation
  is filed in both folders: try "Enséñame el pedido 4581 y el correo de Mecanizados Izar". Drop an
  order in the chat to get its TXT without opening Pedidos. Ask for a routine and Vigía sets it up
  (see above).
- **Pedidos**: the three-step process above, the history of today's 48 orders with search and
  filters, and the TXT export (`/api/pedidos/<number>`).
- **Oportunidades**, **Correos** (`/apps/emails`) and **Reuniones** (`/apps/reuniones`) are in the
  code but not pinned. They show up in the sidebar only while you are in them; they predate the
  Inicio / Histórico / Ajustes pattern.
- **Ajustes**: the mockup's 18 sections, all saved to the database. **Vista de prueba** switches
  role and device to show which sections each profile sees.
- **⌘K** searches apps, conversations, orders and tenders. There is a dark theme under Preferencias.

## What is simulated

- There is no login: you are Iñigo Eraña, administrator.
- Obe does not call a model. Routing and replies are scripted in `lib/departments.ts` and read the
  current data; edits to the record on screen are real writes.
- Uploads only use the file name (an image also keeps a small preview for the chat); the server
  creates a plausible order from it.
- Connections (Gmail, Drive…) only change flags in the database. Routines never run on a timer:
  the Vigía bots carry their last run from the seed.

## Where things live

| Path | Contents |
| --- | --- |
| `db/schema.ts` | Tables (Drizzle) |
| `db/seed-data.ts` | The demo story: the night's emails and the six decisions, 48 orders, tenders, Obe's conversations… |
| `lib/data.ts` | Every read (server-only) |
| `lib/actions.ts` | Every write (server actions) |
| `lib/departments.ts` | Obe's departments: what each is about, and its replies and edits; Vigía's replies |
| `lib/vigia.ts` | How Obe reads a routine from a message (hour, days, commands, name), with `vigia.test.ts` |
| `lib/app-nav.ts` | Each mini-app's sidebar entries and process steps |
| `lib/settings-config.ts` | Settings sections and which profile sees each |
| `app/(main)/` | Screens with the sidebar: Inicio, Obe, apps |
| `app/ajustes/` | Settings, with their own navigation |
| `app/api/` | TXT download |
| `components/apps/` | Mini-app frame (Obe panel), page head, settings |
| `components/obe/` | Obe's conversation list and conversation |
| `components/client/` | Interactive parts: side panel, conversation, drop zone, nav groups… |
| `app/globals.css` | The mockup's styles |

## Building on top

- **Add a mini-app**: follow `.claude/skills/building-mini-apps/SKILL.md`. Every calibration made so far is
  in its `calibrations.md`.
- **Change the story**: edit `db/seed-data.ts`, then `npm run db:seed`.
- **Add a table or column**: edit `db/schema.ts`, then `npm run db:push`.
- **Add a write**: add a server action in `lib/actions.ts` and end it with
  `revalidatePath("/", "layout")` so badges, lists and Obe's panel refresh.
- **Add a page**: the app uses Cache Components, so a page renders its static frame and wraps
  anything that reads the database in its own `<Suspense>`. Copy a Pedidos page.
