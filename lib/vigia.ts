/**
 * Vigía: the routines that set Obe's bots working when nobody is behind them. Each routine is its
 * own Vigía bot (`apps.kind = "vigia"`), created and changed only by writing to Obe in the chat.
 *
 * Everything here is pure (no database), so the chat's scripted understanding of a routine can be
 * tested on its own: what routes to Vigía, the hour and days in a message, the commands ("pausa"),
 * the routine's name and what it does, and when it runs next.
 */

/** The route of routines (see `ROUTES` in departments.ts). Each routine is its own Vigía bot. */
export const VIGIA = "vigia";

/** Words only Vigía owns: a match sends the message to Vigía (see `ROUTES` in departments.ts). */
export const VIGIA_MATCH =
  /\brutinas?\b|\bcada\s+(?:d[ií]a|ma[ñn]ana|tarde|noche|semana|hora|\d+\s*min|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)|\btodos\s+los\s+(?:d[ií]as|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bados|domingos)|\ba\s+diario\b|\bde\s+lunes\s+a\s+viernes\b|\bentre\s+semana\b|recu[eé]rdame|av[ií]same|\bvig[ií]a\b/i;

export const STATUS_LABEL: Record<string, string> = {
  borrador: "Borrador",
  activa: "Activa",
  pausada: "En pausa",
  borrada: "Borrada",
};

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DEFAULT_TIME = "08:00";

/** Lower case without accents, for matching only. */
const norm = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const pad = (n: number) => String(n).padStart(2, "0");

const HOURS = ["una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
/** "a las 7", "a la una", "a las ocho y media", "a las 9 menos cuarto", "a las 7 de la tarde". */
const TIME = String.raw`\ba las? (\d{1,2}|(?:${HOURS.join("|")})\b)(?:[:.h](\d{2}))?(?:\s+y\s+(media|cuarto)|\s+(menos)\s+cuarto)?(?:\s*h(?:oras)?\b)?(?:\s+(?:de la (ma[ñn]ana|tarde|noche|madrugada)|del (mediod[ií]a)))?`;

/**
 * The hour in a message, as "HH:MM". Said without a part of the day, 1 to 5 is the afternoon (nobody
 * sets a work routine for 3 at night by saying "a las 3"); 6 to 12 is read as said.
 */
export function parseTime(text: string): string | null {
  const m = norm(text).match(new RegExp(TIME));
  if (!m) return null;
  const [, said, mm, plus, minus, part] = m;
  let h = /^\d/.test(said) ? Number(said) : HOURS.indexOf(said) + 1;
  let min = Number(mm ?? 0);
  if (h > 23 || min > 59) return null;
  if (plus) min = plus === "media" ? 30 : 15;
  if (part === "tarde" && h < 12) h += 12;
  else if (part === "noche") h = h === 12 ? 0 : h >= 6 && h < 12 ? h + 12 : h;
  else if (!part && h >= 1 && h <= 5 && !said.startsWith("0")) h += 12;
  if (minus) {
    const t = (h * 60 - 15 + 1440) % 1440;
    [h, min] = [Math.floor(t / 60), t % 60];
  }
  return `${pad(h)}:${pad(min)}`;
}

/** "de lunes a viernes", "cada día", "todos los miércoles" → the routine's days label. */
export function parseDays(text: string): string | null {
  const t = norm(text);
  if (/\bde lunes a viernes\b|\bentre semana\b|\blaborables\b/.test(t)) return "De lunes a viernes";
  if (/\bcada dia\b|\btodos los dias\b|\ba diario\b|\bdiariamente\b/.test(t)) return "Cada día";
  const day = t.match(/\b(?:cada|todos los|los)\s+(lunes|martes|miercoles|jueves|viernes|sabado|domingo)s?\b/);
  if (day) return `Cada ${WEEKDAYS.find((w) => norm(w) === day[1])}`;
  if (/\bcada semana\b|\bsemanal(?:mente)?\b/.test(t)) return "Cada lunes";
  return null;
}

/** "pausa", "reanuda", "bórrala". A bare "para" is a preposition, never a command. */
export function parseCommand(text: string): "pausar" | "reanudar" | "borrar" | null {
  const t = norm(text);
  if (/\b(?:pausa|pausas|pausamos|pausar|pausala|pausalo|deten|detenla|detener)\b/.test(t)) return "pausar";
  if (/\b(?:reanuda|reanudas|reanudamos|reanudala|reanudar|reactiva|reactivala|activala)\b/.test(t)) return "reanudar";
  if (/\b(?:borra|borras|borramos|borrala|borrar|elimina|eliminala|eliminar|quitala)\b/.test(t)) return "borrar";
  return null;
}

/** "nueva rutina", "hazme una rutina", "¿me creas una rutina?", "haz una nueva": a new routine even where one exists. */
export function wantsNew(text: string) {
  const t = norm(text).trim();
  return (
    /\b(?:nueva|otra)\s+rutina\b|\brutina\s+nueva\b/.test(t) ||
    /\b(?:crea(?:r|s|me)?|haz(?:me)?|haces|pon(?:me)?|pones|programa(?:r|s|me)?|anade|quiero|necesito)\s+(?:(?:una|otra)\s+)?(?:nueva\s+)?rutina\b/.test(t) ||
    /(?:^|\b(?:crea(?:me)?|haz(?:me)?|pon(?:me)?|quiero)\s+)(?:una|otra)(?:\s+nueva)?[\s.!]*$/.test(t)
  );
}

/** "pásaselo también a Pedidos", "que lo vea Reuniones": the routine also hands work to the departments named. */
export const handsOff = (text: string) =>
  /\bpas(?:a|ale|ales|alo|ala|aselo|asela|aselos|ar|arle|arselo)\b|\bque (?:lo|la|los|las) vean?\b|\btambien a\b/.test(norm(text));

/** What to write instead of asking: "¿la pones a las 8?" → "a las 08:00". Questions never change a routine. */
export function editHint(text: string): string | null {
  const time = parseTime(text);
  if (time) return `a las ${time}`;
  const days = parseDays(text);
  if (days) return days.toLowerCase();
  const command = parseCommand(text);
  return command ? { pausar: "pausa", reanudar: "reanuda", borrar: "bórrala" }[command] : null;
}

/** Whether a message is about a routine that exists: a command, one of `names`, or "la / esa rutina". "Otra rutina" never is. */
export const refersToRoutine = (text: string, names: string[]) =>
  !wantsNew(text) &&
  (!!parseCommand(text) || /\b(?:la|esa|esta|mi) rutina\b/.test(norm(text)) || names.some((n) => norm(text).includes(norm(n))));

/**
 * The routines a message names, outside a routine's own conversation ("pausa la rutina del correo"):
 * by name; else those that first hand work to the first department named; else any that hands work
 * to one. `depts` are the departments the message names, in order.
 */
export function pickRoutine<T extends { name: string; wakes: string[] }>(text: string, bots: T[], depts: string[]): T[] {
  const t = norm(text);
  const byName = bots.filter((b) => t.includes(norm(b.name)));
  if (byName.length || !depts.length) return byName;
  const first = bots.filter((b) => b.wakes[0] === depts[0]);
  return first.length ? first : bots.filter((b) => b.wakes.some((w) => depts.includes(w)));
}

/**
 * Whether a message goes to Vigía. `routes` are what it names (`routesOf`, Vigía included); `home`
 * is the kind of the conversation's first bot; `inVigia`, whether a routine is filed there too (one
 * made from a department's panel); `routines`, the names of the routines that can still change: a
 * message that names one goes to Vigía from anywhere ("pausa la lectura del correo").
 *
 * In a routine's conversation, everything about the routine stays with it: what names no department,
 * a new hour, days or state, and a hand-off ("pásaselo también a Pedidos"). Elsewhere a routine word
 * sends it to Vigía, unless it is a question about a department's work ("¿cuántos pedidos entran
 * cada día?") or an "avísame / recuérdame" with no schedule ("avísame cuando salga el pedido 4581").
 */
export function goesToVigia({
  text,
  routes,
  home,
  inVigia,
  routines = [],
}: {
  text: string;
  routes: string[];
  home: string | null;
  inVigia: boolean;
  routines?: string[];
}) {
  const depts = routes.filter((r) => r !== VIGIA);
  const edits = !!(parseTime(text) || parseDays(text) || parseCommand(text));
  if (home === VIGIA) return !depts.length || edits || handsOff(text) || routes.includes(VIGIA);
  if (routines.some((name) => norm(text).includes(norm(name)))) return true;
  if (inVigia && edits && !depts.length) return true;
  if (!routes.includes(VIGIA)) return false;
  if (!depts.length || /\brutinas?\b|\bvigia\b/.test(norm(text))) return true;
  if (intentOf(text) === "question") return false;
  return VIGIA_MATCH.test(text.replace(/recu[eé]rdame|av[ií]same/gi, ""));
}

/** Questions never change a routine; only statements do. */
export const intentOf = (text: string): "question" | "statement" => (/[?¿]/.test(text) ? "question" : "statement");

const LEAD_IN =
  /^\s*[¿¡]?\s*(?:(?:me\s+)?(?:puedes|podr[ií]as)\s+)?(?:me\s+)?(?:(?:crea(?:r|s|me)?|haz(?:me)?|hacerme|haces|pon(?:me)?|ponerme|pones|programa(?:r|s|me)?|añade|quiero|necesito)\s+)?(?:(?:una|otra|nueva)\s+)?(?:nueva\s+)?rutina(?:\s+nueva)?\s*(?:que\s+|para\s+|de\s+|:\s*)?/i;
const TIME_WORDS = new RegExp(TIME, "gi");
const DAY_WORDS =
  /\b(?:de lunes a viernes|entre semana|(?:los\s+)?d[ií]as laborables|cada d[ií]a|todos los d[ií]as|a diario|diariamente|cada semana|(?:cada|todos los|los)\s+(?:lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)s?)(?![\p{L}])/giu;

/** What the routine does: the message without its schedule and the "crea una rutina que" lead-in. */
export function taskOf(text: string): string {
  const t = text
    .replace(LEAD_IN, "")
    .replace(DAY_WORDS, " ")
    .replace(TIME_WORDS, " ")
    .replace(/\s+/g, " ")
    .replace(/^(?:\s|,|;|:|y\s)+/i, "")
    .replace(/[\s,;:.?!]+$/, "")
    .trim();
  if (!t) return "Revisa y te avisa si algo necesita tu atención.";
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
}

const NOUNS: Record<string, string> = {
  emails: "Correo",
  pedidos: "Pedidos",
  oportunidades: "Licitaciones",
  reuniones: "Reuniones",
};

/** Department names by slug, for a client's own departments (`NOUNS` only knows the base's). */
export type Names = Record<string, string>;

/** "Correo de las 07:00": named after the first bot it hands work to. */
export const routineName = (wakes: string[], time: string, names: Names = {}) =>
  `${NOUNS[wakes[0]] ?? names[wakes[0]] ?? "Recordatorio"} de las ${time}`;

/** The departments a routine hands work to, in the order the message names them ("el correo y los pedidos"). */
export const byMention = (text: string, routes: { slug: string; match: RegExp }[]) =>
  routes
    .map((r) => ({ slug: r.slug, at: text.search(r.match) }))
    .filter((r) => r.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((r) => r.slug);

type Schedule = { wakes: string[]; time: string };

/** The name after the hour or hand-offs change: an automatic name ("Correo de las 07:00") follows them; a chosen one stays (null). */
export const renamed = (name: string, before: Schedule, after: Schedule, names: Names = {}) =>
  name === routineName(before.wakes, before.time, names) ? routineName(after.wakes, after.time, names) : null;

/** The routine a message asks for. `wakes` are the departments it names (their slugs). */
export function draftFrom(text: string, wakes: string[], names: Names = {}) {
  const parsed = parseTime(text);
  const time = parsed ?? DEFAULT_TIME;
  return {
    name: routineName(wakes, time, names),
    description: taskOf(text),
    time,
    days: parseDays(text) ?? "Cada día",
    timeDefaulted: !parsed,
  };
}

function runsOn(days: string, weekday: number) {
  if (days === "De lunes a viernes") return weekday >= 1 && weekday <= 5;
  const named = WEEKDAYS.findIndex((w) => days === `Cada ${w}`);
  return named === -1 || named === weekday;
}

function at(base: Date, offsetDays: number, time: string) {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(base);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d;
}

/** "hoy a las 17:00", "mañana a las 07:00", "el lunes a las 07:00"; null for a time that is not HH:MM. */
export function nextRun(time: string, days: string, now: Date): string | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  for (let offset = 0; offset <= 7; offset++) {
    const d = at(now, offset, time);
    if (d <= now || !runsOn(days, d.getDay())) continue;
    const when = offset === 0 ? "hoy" : offset === 1 ? "mañana" : `el ${WEEKDAYS[d.getDay()]}`;
    return `${when} a las ${time}`;
  }
  return null;
}

/** The routine's latest run at `time` that has already happened (on a weekday, if it only runs then). */
export function lastRun(time: string, weekdaysOnly: boolean, now: Date): Date {
  let offset = 0;
  let d = at(now, offset, time);
  while (d > now || (weekdaysOnly && (d.getDay() === 0 || d.getDay() === 6))) d = at(now, --offset, time);
  return d;
}
