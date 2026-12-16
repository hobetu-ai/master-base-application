---
name: building-mini-apps
description: Use when planning an obe. client demo (what to agree with Santiago or the client before building), starting a demo from the base_plat base app, adding or changing a mini-app (a department such as Pedidos, Facturas or Oportunidades), or changing Inicio, Obe's conversations, bots or decisions in an obe. demo.
---

# Building obe. demos and mini-apps

## Overview

An obe. demo shows a client their own work run by one agent, Obe, through its bots. It shows:
- what came in overnight;
- what Obe did with it;
- the few cases that need a person.

Every rule below is a calibration Santiago made on a real client demo (December 2026) or agreed
with Borja. `calibrations.md` lists each one with its origin. Treat them as requirements, not
style tips. When a demo confused a client, the cause was always one of these: too many CTAs,
nested navigation, or text explaining the screen.

**Reference implementation:** the base app (GitHub `hobetu-ai/master-base-application`).
- For a process, copy Pedidos.
- For Inicio, copy the six seeded decisions.

**Files:**
- This file: what to build and how to check it.
- `building.md`: how to build it, file by file.
- `calibrations.md`: the log of every calibration.

## The platform

| Surface | What it is |
| --- | --- |
| **Inicio** (home) | "Necesitan tu decisión": only the cases Obe could not settle alone, newest first, filling the page. Each row is a bold sentence plus one white pill per bot, and opens the conversation where Obe asks |
| **Obe** | The only agent. Its conversations are listed like Claude's, in one folder per department, and a conversation can sit in several folders |
| **Bots** | Each department of Obe is a bot, of one of three kinds. **Process bots** run a piece of work (Pedidos, Oportunidades). **System bots** own a system the work goes through (Correos, Reuniones, AS/400, Synergy). **Vigía bots** are the automations: one per routine, created in the chat |
| **Mini-apps** | A department's screens. A process mini-app has Inicio (its linear process), Histórico and Ajustes in the sidebar. Obe opens beside them |
| **Ajustes** | Settings. Ajustes → Agentes → Obe lists the process and system bots. Routines are never in Ajustes |
| **Uso de la semana** | A bar above Ajustes in the sidebar: this week's AI usage against the plan |

There are two different "Inicio" screens: the app's home (decisions) and a mini-app's process.
Say which one you mean.

## Step 1: agree the demo in the client's dimensions

Before building anything, fill in the spec below from the client material in the client folder
(transcripts, Excalidraw flows, emails, documents). Send it to Santiago and wait for an OK.

**With no client material** (a new prospect, an empty folder), still send the spec. Build it from
the base app's cases, mark every invented company, person and branch *[por confirmar]*, and add the
questions to ask the client, one per dimension below. Build only after the OK.

These are also the dimensions we use to talk with the client about their demo. Each one maps to
something on screen:

| Dimension | What we ask the client | What it becomes |
| --- | --- | --- |
| **Procesos** | What work does the team repeat, and who does it? (one person runs pedidos, another ofertas) | A process bot and its mini-app: input → review → output |
| **Sistemas** | Where does information come from, and where must it end up? (mailbox, meetings, AS/400, Synergy, Drive) | A system bot per system. Systems with screens get a mini-app (Correos, Reuniones); the rest appear as pills and sign what Obe writes there |
| **Entradas** | How does work arrive? (an email, a meeting, a PDF, a date: "cuando toque") | What opens a case (table below) |
| **Casos** | When must a person decide? Walk their flow diagram branch by branch (complete, missing information, change, cancel, new customer…) | Decisions on Inicio: 5–7, all different, each naming who and what to do |
| **Salidas** | What does each process produce, and where does it go? (TXT for the ERP, a reply, a record in Synergy) | The last step's download, the draft reply, or a write to a system: the option the person picks is written there and the system bot signs it |

Where a case comes from decides its first message and its pills:

| Entrada | First message in its conversation | Pills |
| --- | --- | --- |
| An email | Obe · Correos hands it over: "Ha llegado un correo de…: se lo paso a Pedidos" | Correos · the process · the system it writes to |
| A meeting | Obe · Reuniones hands it over: "En la reunión con… se acordó…: se lo paso a Oportunidades" | Reuniones · the process · the system |
| A date or an hour ("cuando toque") | A Vigía bot wakes the process bot at its hour, and the process bot opens it: "Hoy toca…" | The process · the system |
| A document dropped in the chat | Not a case: the person is already there, and the output card shows in the chat | none |

Two cases are of different kinds when the person does something different: write a reply with
the missing data, choose between two records, confirm a change, cancel, create a customer, confirm
a link to a record in a system. Branches that end in the same action (a missing address, a missing
quantity) are one kind: show one of them.

| **Lo que no se ve** | What should the team never have to look at? (customer lists, catalogues) | Rows in Ajustes. Obe flags what needs attention |

The spec to send:

| Part | Fill in |
| --- | --- |
| Departamento | Name, slug, kind (`proceso` or `sistema`), what it does in one sentence |
| Proceso | 2–4 steps. For each: step name, what the screen shows, the one CTA label, where the CTA leads |
| Salida | What the last step produces, and the button that downloads or sends it |
| Sistemas | The systems it reads from and writes to: these become pills on its cases |
| Casos para Inicio | For each case: the bold sentence; the bots in order; the two options, or the draft reply; what each option writes, and where |
| Histórico | Columns, filters, and what a row opens |
| Ajustes | Master data |
| Rutinas | The Vigía bots: name, days and hour, what each does and the bots it hands work to |
| Obe | What it answers on each screen; edits it makes when asked; what it does with a dropped document; the words that route a conversation to it |
| Oculto | What the user does NOT see |

## Calibrations

### Inicio (home)

| Rule | How |
| --- | --- |
| Only what needs a decision | No tasks, recent entries, KPIs, help button or other sections. The list is the page, titled "Necesitan tu decisión", with the count and the date at the top right |
| It fills the screen | Six cases by default (5–7), all of different kinds. The rows share the window's height (`.todos`); no empty half page |
| Cases come from the client's flows | One case per branch of the flows agreed with them, using their companies, people and references |
| The bold line says what happened and what to do | One plain sentence naming the company and the person: "Ha llegado un pedido de Bombas Nervión al que le faltan datos. Escribe a Iker para pedírselos." Never the record's name ("Pedido 4587 de Talleres Ibaizabal") |
| Under it, one pill per bot | In order: the system it came through → the department's process bot → any other process bot → the system the answer is written to ("Obe · Correos", "Obe · Pedidos", "Obe · AS/400"). `getPending` sorts them. All pills white; the kind shows only on hover |
| A row opens the exact conversation | Obe has already done the work there: the data, the draft, the two options |
| Missing information means a draft reply | The conversation holds the reply to the person, editable, with "Enviar respuesta" |
| Usage is weekly | "Uso de la semana" bar above Ajustes, linked to Costes |

### Obe and the bots

| Rule | How |
| --- | --- |
| One agent | Never add an agent, an agent picker or an agents dropdown. A department is a bot of Obe |
| Conversations live in department folders | Obe files them itself. Route on words only that department uses ("factura", "IVA"), never shared ones ("proveedor", "cliente", "de acuerdo") |
| Two departments share a noun | "Pedido" in Pedidos and Compras: route each on its qualifier or reference ("pedido de compra", "OC-…" vs "pedido 4582"). A message with only the shared noun stays in the conversation's folder |
| A message about two departments goes to both | "El pedido 4581 y el correo que lo trajo": the Pedidos and Correos bots each answer their part, labelled, and the conversation is filed in both folders |
| Three kinds of bot | Process bots (`apps.kind = "proceso"`), system bots (`"sistema"`) and Vigía bots (`"vigia"`). A system without screens is `payload.system` on the decisions that write to it |
| Vigía bots | Every automation is a Vigía bot, one per routine, and the base ships five. A demo's routines are Vigía bots seeded with their conversation (request, card, last run) and named after the client's flows ("Lectura del correo" hands the night's mail to Correos). Routines are created and changed only by writing to Obe, never in Ajustes or a mini-app's Ajustes. A new department's words never include schedule words ("cada día", "a las") |
| Emails and meetings are separate bots | Correos (`/apps/emails`) and Reuniones (`/apps/reuniones`) |
| The bot that acts signs the message | The Correos bot hands the email over, the process bot asks, and the system bot confirms what it wrote ("Obe · AS/400: Hecho…") |
| Obe is the only voice in copy | Write "la pregunta de Obe", never "…de Facturas" or "Facturas ha leído…". Labels such as "Obe · Facturas" are fine |
| Obe opens beside the screen | The top-right bubble opens a resizable side panel, and the screen reflows to the width that is left |
| Obe acts on the screen | It reads the record on the current screen and edits it on request; the screen refreshes |
| The process runs from the chat | A document dropped in the chat goes through the whole process, and the output shows as an editable card |

### Mini-app screens

| Rule | How |
| --- | --- |
| Navigation lives only in the sidebar | Each mini-app is a collapsible group with Inicio, Histórico and Ajustes. No tabs, breadcrumbs, "Volver" links or secondary menus |
| The mini-app's Inicio is a linear process | input → review → output → back to Inicio, one step per screen |
| One CTA per screen, at the bottom right | Atrás sits beside it from step 2 on. Moving forward and back happens only there |
| Going back lets the user edit, and the edit reaches the output | Build the output from the database on every render; never store a snapshot |
| Screens fill the full width and height | The main block grows; no centred cards or `max-width` wrappers |
| No titles on process steps | The app name and the step tracker are the heading. Histórico and Ajustes get a one-word title |
| No explanatory text | No intro paragraph, hint or subtitle anywhere under a heading |
| Show only what is acted on | Master entities (customers, suppliers, products) are rows in Ajustes, not screens |
| No extra actions | No "Guardar borrador", "Rechazar", "Nuevo" next to the CTA. Other actions go through Obe or a pencil on the value |
| Only the client's processes | Remove mini-apps the client does not use |
| Copy is Spanish (es-ES) | Format numbers and dates with `lib/format.ts` |

### Demo data

| Rule | How |
| --- | --- |
| The client's world | Their companies, people, references and flows. Name their systems (AS/400, Synergy) when they appear in their flows |
| Nothing dated in the future | Seed dates are relative to now. Before 9:00, "today" is yesterday (`at()` in the seed) |
| Varied | No two cases of the same kind on Inicio. Some cases involve two bots, others three |

### Working with Santiago

| Rule | How |
| --- | --- |
| Agree before building | Send the spec first, even when the flow seems obvious |
| The base is the master copy | A change every demo should get goes into `base_plat/base-app` and this skill, with a row in `calibrations.md`. Then push to `master-base-application` when asked |
| One client or every demo | A change asked for one client stays in that client's demo (the copy `nueva-demo.sh` made). It goes into the base only when Santiago says every demo should get it. If he doesn't say, ask |
| A request that contradicts a calibration | Say which calibration it changes. Once he confirms, change the rule here and add the new calibration to the log |
| Never touch a demo he is presenting | Do not reseed or drop its database without asking |

## Building it

`building.md` covers, with code:
- the file-by-file steps;
- a department in Obe, and several departments in one conversation;
- decisions on Inicio;
- documents in the chat;
- full screen;
- the sharp edges of the base app.

## Verify before saying it is done

1. `npm run lint` and `npx tsc --noEmit -p .` are clean. Every new route returns 200.
2. **Inicio**, at 1440×900. Wait for hydration: an element with a `__reactProps…` key.
   - Only the decision list shows, and it reaches the bottom of the window.
   - Each new case has a bold sentence that names who and what to do.
   - Each new case has white pills in order (system it came through → process → other process → system written to).
   - Opening a case lands in its conversation, which is listed in each department's folder.
   - Answering a case writes the record, the right bot signs the confirmation, and the count drops.
3. **Process screens.**
   - Exactly one visible `.purple.big`, inside `.actionbar` at the bottom right, with Atrás beside it from step 2 on.
   - No `h1` in `.pagehead` on process steps, no `p` under any heading, no tabs or back links.
   - The main block reaches the action bar at 1440×900 and at 1440×700.
4. **Side panel.** Open it on step 2: the screen reflows to one column. Drag the divider, and the layout follows.
5. **Going back.** Go back from the output to review, change a value, go forward: the output shows the change.
6. **Edits through Obe.** In the panel, dictate a change: the reply confirms it and the screen shows it.
7. **Routing.**
   - A conversation about the department is filed in its folder.
   - A message naming the department and "correo" is filed in both folders, and both bots answer.
8. **Documents in the chat.** Drop a document in a new conversation: the output card shows. Edit it and save: the reply says what changed, and the screen, the card and the download agree.
9. No console errors. Hidden copies of previous screens stay in the DOM, so scope selectors to visible elements.

## Red flags: stop and fix

| You are about to… | Instead |
| --- | --- |
| Add a section, card or widget to Inicio (tareas, entradas recientes, KPIs, ayuda) | Inicio lists decisions only. The rest belongs in a mini-app, or Obe says it |
| Use a record's name as the bold line ("Pedido 4587 de…", "Factura 219") | A sentence: what happened and what to do, naming who |
| Put two cases of the same kind on Inicio | Pick another branch of the client's flow |
| Colour some pills, or style process and system bots differently | All pills white |
| Make a mini-app for the AS/400 or Synergy | `payload.system` on the decisions that write there |
| File a conversation about an order and its email in one folder | `routesOf` files it in both, and both bots answer |
| Merge emails and meetings into one bot | Correos and Reuniones |
| Create an agent for the department, or an agent picker | Add a department in `lib/departments.ts` |
| Write "la pregunta de Facturas", "Facturas ha leído…" | Obe asks and acts: "la pregunta de Obe" |
| Route on a word other departments use ("proveedor", "cliente", "acuerdo", a shared "pedido") | Route on words or references only this department uses |
| Show two cases that end in the same action (two kinds of missing data) | One of them; pick a branch with a different action |
| Invent the client's companies and present them as theirs | Mark them *[por confirmar]* in the spec |
| Change the base for one client's request | Change that client's demo; ask before changing the base |
| Open every case with an email | Use the client's real entradas: meetings and dates too |
| Give a process step a title ("Sube una factura", "Revisa la factura 219") | Drop it; the step tracker says it |
| Add a subtitle, intro or "Aquí puedes…" under a heading | Delete it |
| Put a second button next to the CTA, or buttons in a top bar | One CTA in the `ActionBar` |
| Add a "Volver" link, tabs or a breadcrumb | The sidebar and the `ActionBar` are the only navigation |
| Add tabs such as Pendientes / Procesadas | Histórico filters |
| Link the bubble to the Obe page | `AppFrame`'s side panel |
| Write `@media` for a mini-app screen | `@container desk` |
| Make screens for customers, suppliers or products | Master data rows in Ajustes |
| Store the output file when the document is uploaded | Build it from the database on every render |
| Show a copy of the output in the chat, or a chat that only links to the mini-app | An `outputCard` case: the card is the file, editable |
| Wrap a screen in a narrow centred card | Let the main block fill the screen |
| Date demo data in the future | `at()` keeps it in the past |
| Skip the spec because the flow seems obvious | Send the spec and wait for the OK |
