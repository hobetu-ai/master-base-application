# Calibration log

Every correction Santiago made to the demos, in order, with where it came from. `SKILL.md` holds
them as rules. When Santiago calibrates something new:
1. Add a row here.
2. Change the rule in `SKILL.md`.
3. Change the base app.

Sources:
- **Borja 1**: meeting with Borja on 2026-12-15, interface design.
- **Borja 2**: the Granola meeting "OBE agent architecture and mini-app framework design", 2026-12-15 night.
- **Flows**: the Excalidraw flows made with the client's pedidos and ofertas teams.
- **Santiago**: his corrections while building the first client demo and the base app.
- **Testing**: what testing the skill and the base app showed.

| # | Date | Source | Calibration | Rule in SKILL.md |
| --- | --- | --- | --- | --- |
| 1 | 12-15 | Borja 1 | Remove what the client does not use (Facturas went); keep Pedidos as the reference | Mini-app screens: only the client's processes |
| 2 | 12-15 | Borja 1 | A mini-app has three sidebar entries: Inicio, Histórico, Ajustes | Mini-app screens: navigation |
| 3 | 12-15 | Santiago | The mini-app's group in the sidebar is collapsible | Mini-app screens: navigation |
| 4 | 12-15 | Borja 1 | One CTA per screen; the process is linear | Mini-app screens |
| 5 | 12-15 | Santiago | Every screen fills the full width and height | Mini-app screens: full screen |
| 6 | 12-15 | Santiago | Forward, back and download all live at the bottom right; going back lets you edit, and the edit reaches the output | Mini-app screens |
| 7 | 12-15 | Santiago | Obe's bubble sits at the top right | Obe and the bots: beside the screen |
| 8 | 12-15 | Santiago | No explanatory subtitles under titles | Mini-app screens: no explanatory text |
| 9 | 12-15 | Santiago | Every calibration goes into a skill next to the base app, in `base_plat` | Working with Santiago |
| 10 | 12-15 | Santiago | One agent, Obe: the Pedidos and Comercial agents and the agents dropdown go | Obe and the bots: one agent |
| 11 | 12-15 | Santiago | Obe's page works like Claude: conversations on the left, in folders per department, filed by Obe | Obe and the bots: folders |
| 12 | 12-15 | Santiago | In a mini-app, the bubble opens Obe beside the screen, resizable, and the screen reflows | Obe and the bots: beside the screen |
| 13 | 12-15 | Santiago | Obe knows the current screen and edits it (the TXT) on request | Obe and the bots: acts on the screen |
| 14 | 12-16 | Santiago | Process steps have no title ("Sube un pedido", "Revisa el pedido 4590" went) | Mini-app screens: no titles |
| 15 | 12-16 | Testing | Agree the spec before building; master data are rows in Ajustes; no extra review buttons | Step 1; Mini-app screens |
| 16 | 12-16 | Testing | Copy names Obe, not the department; route only on words the department owns; the screenshot must exist | Obe and the bots; building.md |
| 17 | 12-16 | Santiago | Drop a document in Obe's chat: the bot runs the whole process and the output (TXT) shows in the chat, editable by hand | Obe and the bots: the process runs from the chat |
| 18 | 12-16 | Santiago | The base app is shared as the GitHub repo `master-base-application` | Working with Santiago |
| 19 | 12-16 | Borja 2 | Inicio holds only "Necesitan tu decisión"; recent entries, tasks and the help button go | Inicio: only what needs a decision |
| 20 | 12-16 | Borja 2 | Each item on Inicio opens exactly the conversation that needs the decision | Inicio: opens the exact conversation |
| 21 | 12-16 | Flows | Inicio's cases follow the client's flows: pedidos (complete, missing information, change, cancel, new customer) and ofertas (already registered, missing data) | Inicio: cases from the client's flows |
| 22 | 12-16 | Santiago | An email with missing information is intercepted by the bot, which drafts the reply to the person | Inicio: draft reply |
| 23 | 12-16 | Borja 2 | Usage shows as a bar above Ajustes | Inicio: usage |
| 24 | 12-16 | Santiago | "Uso de la semana", not the month's | Inicio: usage is weekly |
| 25 | 12-16 | Santiago | Inicio takes up the whole page | Inicio: fills the screen |
| 26 | 12-16 | Santiago | The bold line says clearly what happened and what to do ("you got an order with missing information: write to this person"), not the record's name | Inicio: the bold line |
| 27 | 12-16 | Santiago | Under the bold line, the bot in charge (Obe · Pedidos, Obe · Oportunidades) | Inicio: pills |
| 28 | 12-16 | Santiago, Borja 2 | Talking about email and pedidos registers the conversation with both bots | Obe and the bots: two departments |
| 29 | 12-16 | Santiago | Five to seven cases, six by default, all very different; little white space | Inicio: fills the screen; Demo data: varied |
| 30 | 12-16 | Santiago | Cases show several bots working together (email → pedidos) | Inicio: pills |
| 31 | 12-16 | Santiago | A pill around each bot, to show that more than one bot is on the case | Inicio: pills |
| 32 | 12-16 | Santiago | Bots come in two kinds, systems and processes; add system bots such as Obe · AS/400 and Obe · Synergy | Obe and the bots: two kinds |
| 33 | 12-16 | Santiago | Emails and meetings are separate bots | Obe and the bots: Correos and Reuniones |
| 34 | 12-16 | Santiago | All pills white, none purple | Inicio: pills |
| 35 | 12-16 | Testing | Demo data never sits in the future (Obe's answers appeared above the emails they answered) | Demo data: nothing dated in the future |
| 36 | 12-16 | Santiago | Every calibration lives in the skill, and the demo is agreed with the client in these dimensions: procesos, sistemas, entradas, casos, salidas, lo que no se ve | Step 1 |
| 37 | 12-16 | Testing | Pills in order: the system it came through, the department's process bot, other process bots, the system written to | Inicio: pills |
| 38 | 12-16 | Testing | Two cases are different when the person does something different; branches that end in the same action are one kind | Step 1: Casos |
| 39 | 12-16 | Testing | With no client material, the spec uses placeholders marked [por confirmar] and lists the questions for the client | Step 1 |
| 40 | 12-16 | Testing | A change for one client stays in that client's demo; the base changes only when every demo should get it | Working with Santiago |
| 41 | 12-16 | Testing | Cases start from emails, meetings or dates; a choice can be written to a system, signed by its bot | Step 1: Entradas, Salidas; building.md |
| 42 | 12-16 | Testing | Departments that share a noun route on their qualifiers; Pedidos no longer routes on "cliente" | Obe and the bots: shared nouns |
| 45 | 12-16 | Borja 2, Santiago | Vigía is a third kind of bot; every automation is a Vigía bot, and each routine created is its own bot | Obe and the bots: Vigía bots |
| 46 | 12-16 | Borja 2, Santiago | Routines are created and changed in Obe's chat, never in Ajustes; Vigía leaves Preferencias, Agentes and the mini-app's Ajustes | Obe and the bots: Vigía bots |
| 47 | 12-16 | Santiago | "Accesos rápidos" and the "Vista de prueba" note leave Ajustes | Mini-app screens: no explanatory text |
