<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## obe. base app: project notes

See README.md for setup and layout. To plan a demo, add a mini-app or change Inicio, Obe or the bots, follow the skill in `.claude/skills/building-mini-apps/` (`SKILL.md`, `building.md`, and the calibration log in `calibrations.md`).
Conventions that are easy to break:

- Cache Components is on. Every database read goes through `lib/data.ts` (which calls `connection()`) and must render inside a `<Suspense>` **within the page**, below the shared layout; a `loading.tsx` is not enough.
- Client components that call `usePathname()` on dynamic routes must sit inside `<Suspense>`.
- Pages whose only dynamic part is `generateMetadata` reading params render `<DynamicMarker />`.
- Do not write redirect-only pages; add redirects to `next.config.ts`.
- Every write is a server action in `lib/actions.ts` ending with `revalidatePath("/", "layout")`.
- There is one agent, Obe. A mini-app is a department: its conversations are filed in its folder (`sessions.appId`), its decisions carry `appId`, and its routing and replies live in `lib/departments.ts`. Never add another agent.
- A conversation can be filed in several departments (`sessions.alsoIn`): a message that is about two of them (`routesOf`) is answered by both bots, each message labelled with its department (`messages.department`). A decision that came in by email is filed in Correos too, and Inicio shows a white pill per bot.
- Bots are process bots (Pedidos, Oportunidades), system bots (Correos, Reuniones) or Vigía bots (`apps.kind`). Systems without screens (AS/400, Synergy) live on decisions as `payload.system`; their bot signs the confirmation when Obe writes there.
- Every automation is a Vigía bot (`kind = "vigia"`): one per routine, created and changed only in Obe's chat (`vigiaReply` in `lib/departments.ts`, parsing in `lib/vigia.ts`, tested with `npm test`). Whether a message goes to Vigía or to a department is `goesToVigia` in `lib/vigia.ts`: change it there, with a test. Routines never appear in Ajustes, and Vigía bots have no screens.
- A department whose process starts from a document and ends in a file also runs from Obe's chat: a reader (`READERS`) and an editor (`EDITORS`) in `lib/departments.ts`, and a case in `outputCard` (`lib/data.ts`). The chat shows the file as a card built from the database, editable in place.
- A mini-app's layout wraps its screens in `AppFrame`, which puts Obe's side panel next to them. The screen (`.desk`) is a size container: write responsive rules for mini-app screens as `@container desk (…)`, not `@media`, so they react to the width the panel leaves.
- UI copy is Spanish (es-ES, Europe/Madrid); format numbers and dates with `lib/format.ts`.
- Navigation lives only in the sidebar. A mini-app gets its Inicio / Histórico / Ajustes entries from `lib/app-nav.ts`; don't add tabs or breadcrumbs to screens. Moving between the steps of a process happens only in the `ActionBar` at the bottom right: one primary call to action (`.purple.big`) with Atrás beside it. Process steps have no title: `PageHead` shows the app name and the step tracker. Histórico and Ajustes keep a one-word title. No explanatory text anywhere under them.
