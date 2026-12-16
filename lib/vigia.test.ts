import assert from "node:assert/strict";
import { test } from "node:test";
import {
  byMention,
  draftFrom,
  editHint,
  goesToVigia,
  handsOff,
  intentOf,
  lastRun,
  nextRun,
  parseCommand,
  parseDays,
  parseTime,
  pickRoutine,
  refersToRoutine,
  renamed,
  routineName,
  STATUS_LABEL,
  taskOf,
  VIGIA_MATCH,
  wantsNew,
} from "./vigia";

test("routes routine requests only", () => {
  for (const t of [
    "Cada día a las 7 lee el correo",
    "crea una rutina para las licitaciones",
    "Recuérdame los lunes revisar pedidos",
    "de lunes a viernes a las 9 revisa reuniones",
    "todos los lunes busca licitaciones",
  ])
    assert.match(t, VIGIA_MATCH, t);
  for (const t of [
    "¿Cuándo sale el pedido 4581?",
    "Enséñame el correo de Mecanizados Izar",
    "Revisa el pedido de cada cliente",
    "destino: Almacén de Zorrotza",
  ])
    assert.doesNotMatch(t, VIGIA_MATCH, t);
});

test("parseTime", () => {
  assert.equal(parseTime("a las 7"), "07:00");
  assert.equal(parseTime("a las 7:30"), "07:30");
  assert.equal(parseTime("a las 7.30"), "07:30");
  assert.equal(parseTime("a las 7 de la tarde"), "19:00");
  assert.equal(parseTime("a las 12"), "12:00");
  assert.equal(parseTime("a las 19 horas"), "19:00");
  assert.equal(parseTime("lee el correo"), null);
});

test("parseTime reads the hour as it is said", () => {
  assert.equal(parseTime("a las 7 y media"), "07:30");
  assert.equal(parseTime("a las 9 y cuarto"), "09:15");
  assert.equal(parseTime("a las 9 menos cuarto"), "08:45");
  assert.equal(parseTime("a las ocho"), "08:00");
  assert.equal(parseTime("a las siete de la tarde"), "19:00");
  assert.equal(parseTime("a las doce y media"), "12:30");
  assert.equal(parseTime("a la una"), "13:00");
  assert.equal(parseTime("a la 1"), "13:00");
  assert.equal(parseTime("a las 3"), "15:00");
  assert.equal(parseTime("a las 3 de la madrugada"), "03:00");
  assert.equal(parseTime("a las 6"), "06:00");
  assert.equal(parseTime("a las 12 de la noche"), "00:00");
  assert.equal(parseTime("a las 10 de la noche"), "22:00");
  assert.equal(parseTime("a las 12 del mediodía"), "12:00");
  assert.equal(parseTime("a la unidad"), null);
});

test("taskOf strips every way of saying the hour", () => {
  assert.equal(taskOf("cada día a las ocho y media lee el correo"), "Lee el correo.");
  assert.equal(taskOf("a la una revisa los pedidos de lunes a viernes"), "Revisa los pedidos.");
});

test("taskOf strips a request asked as a question", () => {
  assert.equal(taskOf("¿Me creas una rutina que revise los pedidos cada día a las ocho y media?"), "Revise los pedidos.");
  assert.equal(taskOf("¿Puedes hacerme una rutina nueva que lea el correo?"), "Lea el correo.");
  assert.equal(taskOf("hazme una rutina que revise los pedidos"), "Revise los pedidos.");
});

test("parseDays", () => {
  assert.equal(parseDays("de lunes a viernes"), "De lunes a viernes");
  assert.equal(parseDays("entre semana"), "De lunes a viernes");
  assert.equal(parseDays("cada día"), "Cada día");
  assert.equal(parseDays("todos los días"), "Cada día");
  assert.equal(parseDays("cada lunes"), "Cada lunes");
  assert.equal(parseDays("todos los miércoles"), "Cada miércoles");
  assert.equal(parseDays("a las 8"), null);
});

test("parseCommand", () => {
  assert.equal(parseCommand("pausa"), "pausar");
  assert.equal(parseCommand("Páusala"), "pausar");
  assert.equal(parseCommand("reanuda"), "reanudar");
  assert.equal(parseCommand("bórrala"), "borrar");
  assert.equal(parseCommand("pásaselo para Pedidos"), null);
  assert.equal(parseCommand("a las 8"), null);
});

test("wantsNew", () => {
  assert.equal(wantsNew("crea otra rutina cada lunes"), true);
  assert.equal(wantsNew("Nueva rutina: cada día a las 9"), true);
  assert.equal(wantsNew("crea una rutina que lea el correo"), true);
  assert.equal(wantsNew("a las 8"), false);
});

test("wantsNew hears every way of asking for another routine", () => {
  for (const t of [
    "hazme una rutina que revise los pedidos",
    "haz otra rutina cada viernes",
    "ponme una rutina a las 9",
    "programa una rutina para las reuniones",
    "añade una rutina de lunes a viernes",
    "quiero una rutina que lea el correo",
    "quiero otra rutina",
    "una rutina nueva: cada lunes a las 10",
    "haz una nueva",
    "¿Me creas una rutina que lea el correo?",
  ])
    assert.equal(wantsNew(t), true, t);
  for (const t of ["pon la rutina del correo a las 8", "pausa la rutina", "busca una nueva licitación", "a las 9"])
    assert.equal(wantsNew(t), false, t);
});

test("intentOf", () => {
  assert.equal(intentOf("¿la pausamos?"), "question");
  assert.equal(intentOf("pausa"), "statement");
});

test("taskOf strips the schedule and the lead-in", () => {
  assert.equal(taskOf("Cada lunes a las 9 busca licitaciones nuevas y avísame"), "Busca licitaciones nuevas y avísame.");
  assert.equal(taskOf("crea una rutina que lea el correo de lunes a viernes"), "Lea el correo.");
  assert.equal(taskOf("crea una rutina cada día"), "Revisa y te avisa si algo necesita tu atención.");
});

test("routineName", () => {
  assert.equal(routineName(["emails", "pedidos"], "07:00"), "Correo de las 07:00");
  assert.equal(routineName(["oportunidades"], "09:00"), "Licitaciones de las 09:00");
  assert.equal(routineName([], "08:00"), "Recordatorio de las 08:00");
});

test("an automatic name follows a new time; a name someone chose stays", () => {
  const before = { wakes: ["oportunidades"], time: "09:00" };
  assert.equal(renamed("Licitaciones de las 09:00", before, { ...before, time: "10:00" }), "Licitaciones de las 10:00");
  assert.equal(renamed("Lectura del correo", { wakes: ["emails"], time: "07:00" }, { wakes: ["emails"], time: "08:00" }), null);
});

test("an automatic name follows its first hand-off", () => {
  assert.equal(
    renamed("Recordatorio de las 08:00", { wakes: [], time: "08:00" }, { wakes: ["pedidos"], time: "08:00" }),
    "Pedidos de las 08:00",
  );
});

test("a client's own department names its routines", () => {
  assert.equal(routineName(["facturas"], "08:00", { facturas: "Facturas" }), "Facturas de las 08:00");
  assert.equal(routineName(["emails"], "07:00", { emails: "Correos" }), "Correo de las 07:00");
  assert.equal(draftFrom("cada día revisa las facturas", ["facturas"], { facturas: "Facturas" }).name, "Facturas de las 08:00");
  assert.equal(
    renamed("Facturas de las 08:00", { wakes: ["facturas"], time: "08:00" }, { wakes: ["facturas"], time: "09:00" }, { facturas: "Facturas" }),
    "Facturas de las 09:00",
  );
});

test("hand-offs follow the order they are named in", () => {
  const routes = [
    { slug: "pedidos", match: /\bpedidos?\b/i },
    { slug: "emails", match: /correos?\b/i },
    { slug: "reuniones", match: /reuni[oó]n/i },
  ];
  assert.deepEqual(byMention("Cada día a las 7 lee el correo y pásale los pedidos a Pedidos", routes), ["emails", "pedidos"]);
  assert.deepEqual(byMention("cada lunes revisa los pedidos", routes), ["pedidos"]);
});

test("draftFrom", () => {
  const d = draftFrom("Cada día a las 7 lee el correo y pásale los pedidos a Pedidos", ["emails", "pedidos"]);
  assert.deepEqual(d, {
    name: "Correo de las 07:00",
    description: "Lee el correo y pásale los pedidos a Pedidos.",
    time: "07:00",
    days: "Cada día",
    timeDefaulted: false,
  });
  const r = draftFrom("crea una rutina que me avise de lunes a viernes", []);
  assert.equal(r.name, "Recordatorio de las 08:00");
  assert.equal(r.days, "De lunes a viernes");
  assert.equal(r.timeDefaulted, true);
});

test("nextRun", () => {
  const wed10 = new Date(2026, 11, 16, 10, 0); // miércoles
  assert.equal(nextRun("17:00", "Cada día", wed10), "hoy a las 17:00");
  assert.equal(nextRun("07:00", "Cada día", wed10), "mañana a las 07:00");
  assert.equal(nextRun("07:00", "Cada lunes", wed10), "el lunes a las 07:00");
  const fri18 = new Date(2026, 11, 18, 18, 0);
  assert.equal(nextRun("07:00", "De lunes a viernes", fri18), "el lunes a las 07:00");
  assert.equal(nextRun("Cada 30 min, de 08:00 a 19:00", "De lunes a viernes", wed10), null);
});

test("lastRun is never in the future", () => {
  const wed06 = new Date(2026, 11, 16, 6, 0);
  assert.equal(lastRun("07:00", false, wed06).getDate(), 15);
  assert.equal(lastRun("05:00", false, wed06).getDate(), 16);
  const mon06 = new Date(2026, 11, 14, 6, 0);
  assert.equal(lastRun("07:00", true, mon06).getDate(), 11); // viernes
});

test("STATUS_LABEL", () => {
  assert.deepEqual(STATUS_LABEL, { borrador: "Borrador", activa: "Activa", pausada: "En pausa", borrada: "Borrada" });
});

test("hand-off wording", () => {
  assert.equal(handsOff("pásaselo también a Pedidos"), true);
  assert.equal(handsOff("que lo vea también Reuniones"), true);
  assert.equal(handsOff("y también a Oportunidades"), true);
  assert.equal(handsOff("a las 8"), false);
  assert.equal(handsOff("¿Cuándo sale el pedido 4581?"), false);
});

test("an edit asked as a question says how to ask for it", () => {
  assert.equal(editHint("¿Puedes ponerla a las 8?"), "a las 08:00");
  assert.equal(editHint("¿la pasamos a de lunes a viernes?"), "de lunes a viernes");
  assert.equal(editHint("¿La pausas?"), "pausa");
  assert.equal(editHint("¿qué hace?"), null);
});

const LIVE = [
  { id: 1, name: "Lectura del correo", wakes: ["emails"] },
  { id: 2, name: "Búsqueda de licitaciones", wakes: ["oportunidades"] },
  { id: 3, name: "Revisión de pedidos", wakes: ["pedidos"] },
  { id: 4, name: "Correo de las 07:00", wakes: ["emails", "pedidos"] },
  { id: 5, name: "Revisar mis pendientes", wakes: [] },
];

test("a routine named outside its conversation is found by name", () => {
  assert.deepEqual(pickRoutine("pausa revisar mis pendientes", LIVE, []).map((b) => b.id), [5]);
  assert.deepEqual(pickRoutine("reanuda la Búsqueda de licitaciones", LIVE, ["oportunidades"]).map((b) => b.id), [2]);
});

test("a routine named by its department is found by its first hand-off", () => {
  assert.deepEqual(pickRoutine("pausa la rutina de pedidos", LIVE, ["pedidos"]).map((b) => b.id), [3]);
  assert.deepEqual(pickRoutine("pausa la rutina del correo", LIVE, ["emails"]).map((b) => b.id), [1, 4]);
  assert.deepEqual(pickRoutine("pausa", LIVE, []), []);
});

test("routing: a routine request goes to Vigía, whatever departments it names", () => {
  const go = (text: string, routes: string[], home: string | null = null, inVigia = false) => goesToVigia({ text, routes, home, inVigia });
  assert.equal(go("Cada día a las 7 lee el correo y pásale los pedidos a Pedidos", ["pedidos", "emails", "vigia"]), true);
  assert.equal(go("¿Me creas una rutina que revise los pedidos cada día?", ["pedidos", "vigia"]), true);
  assert.equal(go("Recuérdame llamar a Iñigo", ["vigia"]), true);
  assert.equal(go("cada día a las 8 revisa los pedidos nuevos", ["pedidos", "vigia"], "proceso"), true);
});

test("routing: a department question with a routine word stays with the department", () => {
  const go = (text: string, routes: string[]) => goesToVigia({ text, routes, home: null, inVigia: false });
  assert.equal(go("¿Cuántos pedidos entran cada día?", ["pedidos", "vigia"]), false);
  assert.equal(go("Avísame cuando salga el pedido 4581", ["pedidos", "vigia"]), false);
  assert.equal(go("¿Cuándo sale el pedido 4581?", ["pedidos"]), false);
});

test("routing: in a routine's conversation, edits and hand-offs stay with the routine", () => {
  const go = (text: string, routes: string[]) => goesToVigia({ text, routes, home: "vigia", inVigia: false });
  assert.equal(go("a las 8", []), true);
  assert.equal(go("pásaselo también a Pedidos", ["pedidos"]), true);
  assert.equal(go("que lea el correo a las 9", ["emails"]), true);
  assert.equal(go("¿Cuándo sale el pedido 4581?", ["pedidos"]), false);
});

test("routing: a routine made from a department's panel is edited there", () => {
  const go = (text: string, routes: string[], inVigia: boolean) => goesToVigia({ text, routes, home: "proceso", inVigia });
  assert.equal(go("a las 9", [], true), true);
  assert.equal(go("pausa", [], true), true);
  assert.equal(go("a las 9", [], false), false);
  assert.equal(go("línea 01: 20 unidades a las 9", ["pedidos"], true), false);
});

test("routing: naming a routine sends the message to Vigía, from anywhere", () => {
  const routines = ["Lectura del correo", "Revisar mis pendientes"];
  const go = (text: string, routes: string[]) => goesToVigia({ text, routes, home: null, inVigia: false, routines });
  assert.equal(go("pausa la lectura del correo", ["emails"]), true);
  assert.equal(go("reanuda revisar mis pendientes", []), true);
  assert.equal(go("Enséñame el último correo", ["emails"]), false);
});

test("a message points at an existing routine by command, by name or as «la rutina»", () => {
  const names = ["Lectura del correo"];
  assert.equal(refersToRoutine("cambia Lectura del correo a las 8", names), true);
  assert.equal(refersToRoutine("pausa", names), true);
  assert.equal(refersToRoutine("pon la rutina del correo a las 8", names), true);
  assert.equal(refersToRoutine("cada día a las 8 lee el correo", names), false);
  assert.equal(refersToRoutine("otra rutina: cada lunes", names), false);
});
