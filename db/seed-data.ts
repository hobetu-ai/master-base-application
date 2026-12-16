import { sql } from "drizzle-orm";
import type { DB } from "./index";
import * as s from "./schema";
import { lastRun } from "../lib/vigia";

/**
 * Demo dataset, taken from the obe. visual mockup (obe-visual-v3.html).
 * Dates are relative to the moment you seed, so the demo always looks like "today".
 */

const TABLES = [
  "activity",
  "documents",
  "ai_usage",
  "variables",
  "memories",
  "connections",
  "inbox_items",
  "messages",
  "sessions",
  "decisions",
  "order_lines",
  "orders",
  "customers",
  "tenders",
  "apps",
  "agents",
  "areas",
  "members",
  "settings",
];

/**
 * "Today" is the last morning that has already happened: seeded before 9:00, the night's emails
 * belong to yesterday, so nothing is dated in the future and new messages sort after them.
 */
function at(dayOffset: number, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  if (d.getHours() < 9) d.setDate(d.getDate() - 1);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
}

function day(dayOffset: number) {
  const d = at(dayOffset, "12:00");
  return d.toISOString().slice(0, 10);
}

const CUSTOMERS = [
  ["Norte Industrial", "Almacén de Zorrotza, Bilbao"],
  ["Talleres Ibaizabal", "Polígono Norte, 12, Basauri"],
  ["Mecanizados Izar", "Pol. Arreche-Ugalde, 4, Durango"],
  ["Suministros Atea", "C/ Iturribide, 28, Galdakao"],
  ["Metal Norte", "Pol. Ugaldeguren II, 7, Zamudio"],
  ["Bombas Nervión", "Ribera de Axpe, 50, Erandio"],
  ["Tornos Arrieta", "Pol. Bidebieta, 3, Lasarte"],
  ["Sistemas Lur", "Parque Tecnológico, 204, Derio"],
] as const;

const PRODUCTS = [
  ["VA-316", "Válvula de acero"],
  ["BR-220", "Brida DN50"],
  ["TB-110", "Tubo de acero 1\""],
  ["RD-80", "Rodamiento 6204"],
  ["MN-12", "Manguito roscado 1/2\""],
  ["FL-09", "Filtro en Y DN25"],
  ["CP-55", "Codo 90º DN40"],
  ["JT-40", "Junta de 40 mm"],
] as const;

export async function seed(db: DB) {
  await db.execute(sql.raw(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`));

  /* People */
  await db.insert(s.members).values([
    { name: "Iñigo Eraña", email: "inigo@ejemplo.com", role: "Administrador", isCurrent: true },
    { name: "Borja Zarauz", email: "borja@ejemplo.com", role: "Miembro" },
    { name: "Santi", email: "santi@ejemplo.com", role: "Miembro" },
  ]);
  const firstName = "Iñigo";

  await db.insert(s.areas).values([
    { name: "Operaciones", owner: "Iñigo Eraña" },
    { name: "Comercial", owner: "Borja Zarauz" },
    { name: "Administración", owner: "Santi" },
  ]);

  /* Obe, the only agent */
  await db.insert(s.agents).values({
    slug: "obe",
    name: "Obe",
    role: "Asistente de la empresa",
    avatar: 0,
    instructions:
      "Archiva cada conversación en su departamento. En Pedidos, contrasta cada destino con el historial del cliente y pregúntame si hay más de una dirección posible.",
    skill: "Revisar pedidos y licitaciones",
    sort: 0,
  });

  /*
   * Apps: each one is a department behind Obe, with its bot. Process bots run a piece of work
   * (Pedidos, Oportunidades); system bots own a system it goes through (Correos, Reuniones). The
   * AS/400 and Synergy bots have no screens: they appear on the decisions they write to. Vigía bots
   * (the routines) are seeded with their conversations further down.
   */
  const [appPedidos, appOportunidades, appEmails, appReuniones] = await db
    .insert(s.apps)
    .values([
      {
        slug: "pedidos",
        name: "Pedidos",
        description: "Revisa pedidos y prepara su envío al ERP.",
        pinned: true,
        screenshot: "/shots/pedidos.png",
        sort: 0,
      },
      {
        slug: "oportunidades",
        name: "Oportunidades",
        description: "Peticiones de oferta y licitaciones.",
        screenshot: "/shots/oportunidades.png",
        sort: 1,
      },
      {
        slug: "emails",
        name: "Correos",
        kind: "sistema",
        description: "Lee el correo y pasa cada mensaje a su departamento.",
        screenshot: "/shots/emails.png",
        sort: 2,
      },
      {
        slug: "reuniones",
        name: "Reuniones",
        kind: "sistema",
        description: "Acuerdos y próximos pasos de las reuniones.",
        screenshot: "/shots/emails.png",
        sort: 3,
      },
    ])
    .returning();

  /* Pedidos */
  const customers = await db
    .insert(s.customers)
    .values(CUSTOMERS.map(([name, address], i) => ({ name, code: String(1007 + i), defaultAddress: address })))
    .returning();

  const orderRows = Array.from({ length: 48 }, (_, j) => {
    const customer = customers[j % 8];
    const special = j < 2;
    return {
      number: special ? [4582, 4587][j] : 4583 - j,
      customerId: customer.id,
      loadedAt: at(0, `07:${String(59 - j).padStart(2, "0")}`),
      total: special ? ["1840.00", "360.00"][j] : `${240 + j * 17}.00`,
      status: j === 0 ? "por_revisar" : "preparado",
      deliveryAddress: special ? (j === 1 ? customer.defaultAddress : null) : customer.defaultAddress,
      documentAddress: j === 0 ? "Bilbao, Bizkaia" : customer.defaultAddress,
      highlightAddress: j === 0,
    };
  });
  const orders = await db.insert(s.orders).values(orderRows).returning();

  await db.insert(s.orderLines).values(
    orders.map((o, j) => {
      const [reference, concept] = j === 1 ? PRODUCTS[7] : j === 0 ? PRODUCTS[0] : PRODUCTS[j % 7];
      return {
        orderId: o.id,
        position: "01",
        reference,
        concept,
        units: j === 1 ? 20 : 10 + ((j * 7) % 30),
        designation: concept,
        highlight: false,
      };
    }),
  );

  /* Oportunidades */
  await db
    .insert(s.tenders)
    .values([
      {
        code: 278,
        title: "Mantenimiento de equipos",
        entity: "Puerto del Norte",
        amount: "42000.00",
        detectedOn: day(0),
        deadline: day(3),
        status: "no_gestionada",
        scope: "Mantenimiento preventivo y correctivo de los equipos de bombeo durante 24 meses.",
        submission: "Electrónica / Antes de las 14:00",
      },
      {
        code: 281,
        title: "Suministro de válvulas",
        entity: "Aguas del Valle",
        amount: "18900.00",
        detectedOn: day(0),
        deadline: day(4),
        status: "no_gestionada",
        scope: "Entrega en un máximo de 10 días.",
        submission: "Electrónica / Antes de las 14:00",
      },
      {
        code: 285,
        title: "Bombas y repuestos",
        entity: "Servicios Urbanos",
        amount: "12600.00",
        detectedOn: day(0),
        deadline: day(5),
        status: "no_gestionada",
        scope: "Lote 1. Bombas. Lote 2. Repuestos.",
        submission: "Electrónica / Antes de las 14:00",
      },
      {
        code: 289,
        title: "Renovación de tuberías",
        entity: "Consorcio Norte",
        amount: "28900.00",
        detectedOn: day(0),
        deadline: day(6),
        status: "gestionada",
        scope: "Sustitución de 1,2 km de tubería de fundición en la red de abastecimiento.",
        submission: "Electrónica / Antes de las 14:00",
      },
      {
        code: 290,
        title: "Vestuario laboral",
        entity: "Ayto. de Demo",
        amount: "7650.00",
        detectedOn: day(0),
        deadline: day(7),
        status: "ruido",
        scope: "Suministro de vestuario laboral para el personal municipal.",
        submission: "Electrónica / Antes de las 14:00",
      },
    ])
    .returning();

  /*
   * Decisiones. Obe reads the email overnight, hands it to the department it belongs to and does what
   * it can on its own; what needs a person waits on Inicio, each in its own conversation.
   * Pedidos follows the client's order flow (an order arrives: complete, missing information, a change, a
   * cancellation, a new customer); Oportunidades follows the offer flow (a request for an offer: incomplete,
   * or already registered under an offer number).
   */
  const [mailNorte, mailBombas, mailIzar, mailMetal, mailZuazo, mailPuerto] = await db
    .insert(s.inboxItems)
    .values([
      {
        kind: "email",
        title: "Pedido 4582",
        subtitle: "Compras, Norte Industrial",
        body: "Adjuntamos el pedido con destino Bilbao.",
        summary: "Norte Industrial envía el pedido 4582 con destino Bilbao, sin decir cuál de sus dos direcciones.",
        linkLabel: "Ver pedido 4582 →",
        linkHref: "/apps/pedidos/4582",
        receivedAt: at(0, "07:59"),
      },
      {
        kind: "email",
        title: "Pedido semana 51",
        subtitle: "Iker Etxebarria, Bombas Nervión",
        body: "Buenos días. Os paso el pedido de esta semana: 12 válvulas VA-316 y 8 bridas. Gracias.",
        summary: "Bombas Nervión envía su pedido semanal sin la referencia de las bridas ni la fecha de entrega.",
        receivedAt: at(0, "07:42"),
      },
      {
        kind: "email",
        title: "Cambio en el pedido 4581",
        subtitle: "Ane Urkiza, Mecanizados Izar",
        body: "Hola. En el pedido 4581 necesitamos 36 tubos en lugar de 24. El resto sigue igual.",
        summary: "Mecanizados Izar pide subir el pedido 4581 de 24 a 36 tubos.",
        receivedAt: at(0, "07:35"),
      },
      {
        kind: "email",
        title: "Cancelación del pedido 4579",
        subtitle: "Jon Arana, Metal Norte",
        body: "Por favor, cancelad el pedido 4579. Ya no lo necesitamos.",
        summary: "Metal Norte pide cancelar el pedido 4579 completo.",
        receivedAt: at(0, "07:20"),
      },
      {
        kind: "email",
        title: "Primer pedido",
        subtitle: "Maite Goikoetxea, Forjas Zuazo",
        body: "Buenos días. Somos Forjas Zuazo, de Galdakao. Os hacemos nuestro primer pedido: 20 codos CP-55. Nuestros datos van en la firma.",
        summary: "Forjas Zuazo, que no es cliente, envía su primer pedido: 20 codos CP-55.",
        receivedAt: at(0, "07:05"),
      },
      {
        kind: "email",
        title: "Petición de oferta: bridas DN50",
        subtitle: "Asier Zubia, Puerto del Norte",
        body: "Hola. Os pedimos oferta de 300 bridas BR-220 para el muelle 4, con entrega en febrero.",
        summary: "Puerto del Norte pide oferta de 300 bridas BR-220; ayer llegó la misma petición de otra persona.",
        receivedAt: at(0, "06:30"),
      },
    ])
    .returning();
  const mail = (m: { id: number }) => `/apps/emails/correo/${m.id}`;

  const decisions = await db
    .insert(s.decisions)
    .values([
      {
        appId: appPedidos.id,
        recordKind: "order",
        recordId: orders[0].id,
        recordHref: "/apps/pedidos/4582",
        effect: "delivery_address",
        payload: {
          mail: mailNorte.id,
          triage: "Trae el pedido 4582 en PDF",
          system: "AS/400",
          doneA: "Hecho. El pedido 4582 va al almacén de Zorrotza: lo he puesto así en el AS/400.",
          doneB: "Hecho. El pedido 4582 va a la oficina de Deusto: lo he puesto así en el AS/400.",
        },
        title: "Pedido 4582 de Norte Industrial",
        question: "Norte Industrial tiene dos direcciones y su pedido no dice cuál. Elige adónde lo enviamos.",
        context:
          "El PDF indica Bilbao, pero el cliente tiene dos destinos en el AS/400. En el último pedido usaste el almacén de Zorrotza. ¿Repito ese destino?",
        optionA: "Almacén de Zorrotza",
        optionB: "Oficina de Deusto",
        counterparty: "Norte Industrial",
        amountLabel: "1.840,00 €",
        followUp: "El pedido anterior, el 4521, se entregó en Zorrotza. El PDF de hoy solo especifica la ciudad.",
        createdAt: at(0, "08:00"),
      },
      {
        appId: appPedidos.id,
        recordKind: "email",
        recordId: mailBombas.id,
        recordHref: mail(mailBombas),
        effect: "reply",
        title: "Pedido de Bombas Nervión",
        question: "Ha llegado un pedido de Bombas Nervión al que le faltan datos. Escribe a Iker para pedírselos.",
        context:
          "Ha llegado el pedido semanal de Bombas Nervión, pero le faltan dos datos para darlo de alta: la referencia de las bridas (solo dice «8 bridas») y la fecha de entrega. Te he preparado la respuesta:",
        optionA: "Enviar respuesta",
        optionB: "No responder",
        counterparty: "Bombas Nervión",
        amountLabel: "Pedido semana 51",
        followUp: "En sus tres últimos pedidos, Bombas Nervión pidió la brida BR-220. Si quieres, se lo propongo en la respuesta.",
        payload: {
          to: "Iker Etxebarria (Bombas Nervión)",
          subject: "Re: Pedido semana 51",
          body: `Hola, Iker:\n\nGracias por el pedido. Para darlo de alta nos faltan dos datos:\n\n- La referencia de las 8 bridas (en los últimos pedidos fue la BR-220).\n- La fecha de entrega que necesitáis.\n\nEn cuanto nos lo confirméis, lo tramitamos.\n\nUn saludo,\n${firstName}`,
          mail: mailBombas.id,
          triage: "Es un pedido, y le faltan datos",
          doneA: "He enviado la respuesta a Iker. En cuanto conteste, doy de alta el pedido y te lo dejo aquí.",
          doneB: "De acuerdo, no respondo. El pedido queda a la espera en Correos.",
        },
        createdAt: at(0, "07:42"),
      },
      {
        appId: appPedidos.id,
        recordKind: "order",
        recordId: orders[2].id,
        recordHref: "/apps/pedidos/4581",
        effect: "order_change",
        title: "Pedido 4581 de Mecanizados Izar",
        question: "Mecanizados Izar quiere 36 tubos en vez de 24 en el pedido 4581. Confirma el cambio.",
        context:
          "Mecanizados Izar pide por correo cambiar el pedido 4581: 36 tubos en lugar de 24. El pedido aún no ha salido del almacén. ¿Aplico el cambio en el AS/400?",
        optionA: "Aplicar el cambio",
        optionB: "Mantener el pedido",
        counterparty: "Mecanizados Izar",
        amountLabel: "274,00 € → 411,00 €",
        followUp: "Con 36 tubos el pedido sube a 411,00 €. Hay stock suficiente en el almacén de Durango.",
        payload: {
          mail: mailIzar.id,
          triage: "Pide modificar un pedido",
          system: "AS/400",
          position: "01",
          units: 36,
          doneA: "Hecho. La posición 01 del pedido 4581 lleva ahora 36 unidades en el AS/400, y el TXT ya lo incluye.",
          doneB: "Mantengo el pedido 4581 como estaba.",
        },
        createdAt: at(0, "07:35"),
      },
      {
        appId: appPedidos.id,
        recordKind: "order",
        recordId: orders[4].id,
        recordHref: "/apps/pedidos/4579",
        effect: "order_cancel",
        title: "Pedido 4579 de Metal Norte",
        question: "Metal Norte ya no necesita los 38 manguitos del pedido 4579. Cancélalo o mantenlo.",
        context:
          "Metal Norte pide por correo cancelar el pedido 4579 completo: 38 manguitos MN-12. Todavía no ha salido del almacén. ¿Lo cancelo en el AS/400?",
        optionA: "Cancelar el pedido",
        optionB: "Mantenerlo",
        counterparty: "Metal Norte",
        amountLabel: "308,00 €",
        followUp: "El pedido no tiene nada preparado todavía, así que cancelarlo no tiene coste.",
        payload: {
          mail: mailMetal.id,
          triage: "Pide cancelar un pedido",
          system: "AS/400",
          doneA: "He cancelado el pedido 4579 en el AS/400.",
          doneB: "El pedido 4579 sigue en marcha.",
        },
        createdAt: at(0, "07:20"),
      },
      {
        appId: appPedidos.id,
        recordKind: "email",
        recordId: mailZuazo.id,
        recordHref: mail(mailZuazo),
        effect: "new_customer",
        title: "Cliente nuevo: Forjas Zuazo",
        question: "Forjas Zuazo, que aún no es cliente, ha enviado su primer pedido. Confirma el alta.",
        context:
          "Forjas Zuazo nos hace su primer pedido (20 codos CP-55), pero no está en el AS/400. He sacado sus datos de la firma del correo: Forjas Zuazo, Pol. Industrial Ugarte, 5, Galdakao. ¿Lo doy de alta y preparo el pedido?",
        optionA: "Dar de alta",
        optionB: "No darlo de alta",
        counterparty: "Forjas Zuazo",
        amountLabel: "Primer pedido",
        followUp: "No hay ningún cliente con ese nombre ni con esa dirección en el AS/400.",
        payload: {
          mail: mailZuazo.id,
          triage: "Es un pedido de alguien que aún no es cliente",
          system: "AS/400",
          name: "Forjas Zuazo",
          address: "Pol. Industrial Ugarte, 5, Galdakao",
          line: { reference: "CP-55", concept: "Codo 90º DN40", units: 20, price: 14 },
          doneA: "He dado de alta a Forjas Zuazo en el AS/400 con el código {code} y he preparado su pedido {order}.",
          doneB: "De acuerdo, no lo doy de alta. El correo queda en Correos.",
        },
        createdAt: at(0, "07:05"),
      },
      {
        appId: appOportunidades.id,
        recordKind: "email",
        recordId: mailPuerto.id,
        recordHref: mail(mailPuerto),
        effect: "offer_link",
        title: "Petición de oferta de Puerto del Norte",
        question: "Puerto del Norte ha pedido una oferta que ya está en Synergy como OF-26-0412. Confirma que es la misma.",
        context:
          "Puerto del Norte pide oferta de 300 bridas BR-220. Ayer llegó la misma petición de otra persona de Puerto del Norte y está registrada en Synergy como OF-26-0412. ¿Ligo este correo a esa oferta?",
        optionA: "Ligar a la OF-26-0412",
        optionB: "Registrarla como nueva",
        counterparty: "Puerto del Norte",
        amountLabel: "OF-26-0412",
        followUp: "La OF-26-0412 la pidió ayer Iratxe Gómez, de compras de Puerto del Norte: mismas bridas, mismas cantidades.",
        payload: {
          mail: mailPuerto.id,
          triage: "Es una petición de oferta",
          system: "Synergy",
          doneA: "Hecho. En Synergy, el correo queda ligado a la OF-26-0412.",
          doneB: "La registro en Synergy como una petición nueva.",
        },
        createdAt: at(0, "06:30"),
      },
    ])
    .returning();

  /* Conversaciones con Obe, archivadas por departamento: one per decision, then the rest */
  // Every one came in by email: the Emails bot read it and passed it on, so the conversation is
  // filed in both folders and opens with that hand-off, then the department's question.
  const nightMail = [mailNorte, mailBombas, mailIzar, mailMetal, mailZuazo, mailPuerto];
  const deptName = (appId: number | null) => (appId === appOportunidades.id ? "Oportunidades" : "Pedidos");
  const asked = await db
    .insert(s.sessions)
    .values(
      decisions.map((d) => ({
        appId: d.appId,
        alsoIn: [appEmails.id],
        title: d.title,
        decisionId: d.id,
        createdAt: d.createdAt,
        updatedAt: d.createdAt,
      })),
    )
    .returning();
  await db.insert(s.messages).values(
    decisions.flatMap((d, i) => {
      const m = nightMail.find((x) => x.id === d.payload?.mail)!;
      const who = m.subtitle.includes(",") ? `${m.subtitle.split(",")[0]} (${m.subtitle.split(",")[1].trim()})` : m.subtitle;
      return [
        {
          sessionId: asked[i].id,
          author: "agent",
          department: "Correos",
          body: `Ha llegado un correo de ${who}: «${m.title}». ${d.payload?.triage}: se lo paso a ${deptName(d.appId)}.`,
          linkLabel: "Ver el correo",
          linkHref: mail(m),
          createdAt: asked[i].createdAt,
        },
        { sessionId: asked[i].id, author: "agent", department: deptName(d.appId), body: d.context, createdAt: asked[i].createdAt },
      ];
    }),
  );

  const [general, hoyPedidos, hoyLicitaciones, reuniones, izar, compras] = await db
    .insert(s.sessions)
    .values([
      { appId: null, title: "Resumen del día", createdAt: at(0, "08:05"), updatedAt: at(0, "08:05") },
      { appId: appPedidos.id, title: "Pedidos de esta mañana", createdAt: at(0, "08:01"), updatedAt: at(0, "08:01") },
      { appId: appOportunidades.id, title: "Ofertas de esta noche", createdAt: at(0, "07:31"), updatedAt: at(0, "07:31") },
      { appId: appReuniones.id, title: "Acuerdos de ayer", createdAt: at(-1, "17:00"), updatedAt: at(-1, "17:00") },
      { appId: appPedidos.id, title: "Pedidos de Mecanizados Izar", createdAt: at(-1, "11:20"), updatedAt: at(-1, "11:21") },
      { appId: null, title: "Preparar la reunión con compras", createdAt: at(-2, "16:40"), updatedAt: at(-2, "16:41") },
    ])
    .returning();

  await db.insert(s.messages).values([
    {
      sessionId: general.id,
      author: "agent",
      kind: "briefing",
      body: `Buenos días, ${firstName}. Esta noche he leído los correos de pedidos y de ofertas. ${decisions.length} asuntos necesitan tu decisión: los tienes en Inicio, cada uno en su conversación.`,
      linkLabel: "Ver el primero",
      linkHref: `/obe/${asked[0].id}`,
      createdAt: at(0, "08:05"),
    },
    {
      sessionId: hoyPedidos.id,
      author: "agent",
      kind: "briefing",
      body: "He revisado los 48 pedidos de esta mañana y los correos de la noche. 47 pedidos están preparados para el ERP; cinco asuntos necesitan tu decisión.",
      linkLabel: "Ver la primera pregunta",
      linkHref: `/obe/${asked[0].id}`,
      createdAt: at(0, "08:01"),
    },
    {
      sessionId: hoyLicitaciones.id,
      author: "agent",
      kind: "briefing",
      body: "He leído las peticiones de oferta de esta noche. La de Puerto del Norte ya está en Synergy como OF-26-0412: te la he dejado en Inicio.",
      linkLabel: "Ver la petición",
      linkHref: `/obe/${asked[decisions.findIndex((d) => d.appId === appOportunidades.id)].id}`,
      createdAt: at(0, "07:31"),
    },
    {
      sessionId: reuniones.id,
      author: "agent",
      kind: "briefing",
      body: "He reunido los acuerdos de las dos reuniones de ayer. Compras y operaciones quedaron en responder a los proveedores antes del viernes.",
      linkLabel: "Abrir Reuniones",
      linkHref: "/apps/reuniones",
      createdAt: at(-1, "17:00"),
    },
    { sessionId: izar.id, author: "user", body: "¿Cuántos pedidos nos ha mandado Mecanizados Izar esta semana?", createdAt: at(-1, "11:20") },
    { sessionId: izar.id, author: "agent", kind: "route", body: "Pedidos", createdAt: at(-1, "11:20") },
    {
      sessionId: izar.id,
      author: "agent",
      body: "Seis pedidos, todos con destino en Durango. El último, el 4581, está preparado para el ERP.",
      linkLabel: "Ver pedido 4581",
      linkHref: "/apps/pedidos/4581",
      createdAt: at(-1, "11:21"),
    },
    { sessionId: compras.id, author: "user", body: "Prepárame la reunión con compras del jueves.", createdAt: at(-2, "16:40") },
    {
      sessionId: compras.id,
      author: "agent",
      body: "Te propongo tres puntos: plazos de los proveedores, stock de juntas de 40 mm y entregas de Norte Industrial.",
      createdAt: at(-2, "16:41"),
    },
  ]);

  /* Correos y Reuniones */
  await db.insert(s.inboxItems).values([
    {
      kind: "email",
      title: "Nueva propuesta de suministro",
      subtitle: "Laura Aguirre, Norte Industrial",
      body: "Te propongo dos entregas para el próximo mes. ¿Nos confirmas las fechas?",
      summary: "Laura propone dos entregas para el próximo mes y solicita confirmación de las fechas.",
      receivedAt: at(0, "09:42"),
    },
    {
      kind: "email",
      title: "Información de entrega",
      subtitle: "Talleres Ibaizabal",
      body: "Confirmamos la descarga en el polígono Norte.",
      summary: "Talleres Ibaizabal confirma la descarga en el polígono Norte.",
      receivedAt: at(-1, "16:20"),
    },
    {
      kind: "meeting",
      title: "Reunión de seguimiento",
      subtitle: "Compras y operaciones",
      body: "Revisar los plazos y responder a los proveedores antes del viernes.",
      summary: "El equipo acordó revisar los plazos con compras y responder a los proveedores antes del viernes.",
      nextStep: "Confirmar fechas de entrega.",
      receivedAt: at(-1, "12:00"),
    },
    {
      kind: "meeting",
      title: "Plan comercial",
      subtitle: "Comercial",
      body: "Preparar las ofertas con vencimiento esta semana.",
      summary: "Comercial acordó preparar las ofertas que vencen esta semana.",
      nextStep: "Revisar los pliegos.",
      receivedAt: at(-1, "10:00"),
    },
  ]);

  // A conversation about an order and the email that brought it: Obe asked both bots, and it is
  // filed in both folders.
  const [both] = await db
    .insert(s.sessions)
    .values({
      appId: appPedidos.id,
      alsoIn: [appEmails.id],
      title: "El pedido 4582 y su correo",
      createdAt: at(0, "08:20"),
      updatedAt: at(0, "08:20"),
    })
    .returning();
  await db.insert(s.messages).values([
    { sessionId: both.id, author: "user", body: "Enséñame el pedido 4582 y el correo que lo trajo.", createdAt: at(0, "08:20") },
    { sessionId: both.id, author: "agent", kind: "route", body: "Pedidos y en Correos", createdAt: at(0, "08:20") },
    {
      sessionId: both.id,
      author: "agent",
      department: "Pedidos",
      body: "El pedido 4582 de Norte Industrial está en el AS/400. Antes de exportarlo falta elegir la dirección de entrega: te lo he preguntado en Inicio.",
      linkLabel: "Ver pedido 4582",
      linkHref: "/apps/pedidos/4582",
      createdAt: at(0, "08:20"),
    },
    {
      sessionId: both.id,
      author: "agent",
      department: "Correos",
      body: `El correo es «${mailNorte.title}», de ${mailNorte.subtitle}. Dice: «${mailNorte.body}»`,
      linkLabel: "Ver el correo",
      linkHref: mail(mailNorte),
      createdAt: at(0, "08:20"),
    },
  ]);

  /*
   * Vigía: every automation is a Vigía bot, one per routine, created in the chat. Each conversation
   * holds how it was asked for, the routine card, and its last run.
   */
  const now = new Date();
  const weekday = now.getDay() >= 1 && now.getDay() <= 5;
  const slot = new Date(now);
  slot.setMinutes(now.getMinutes() < 30 ? 0 : 30, 0, 0);
  const inHours = weekday && slot.getHours() >= 8 && (slot.getHours() < 19 || (slot.getHours() === 19 && slot.getMinutes() === 0));
  const routines = [
    {
      slug: "vigia-correo",
      name: "Lectura del correo",
      days: "Cada día",
      time: "07:00",
      wakes: ["emails"],
      description: "Lee el correo de la noche y pasa cada mensaje a su departamento.",
      asked: "Cada día a las 7 lee el correo y pásale cada mensaje a su departamento",
      ran: lastRun("07:00", false, now),
      report: `A las 07:00 he leído los correos de la noche y se los he pasado a Obe · Correos: ${decisions.length} necesitan tu decisión.`,
      link: ["Ver en Inicio", "/"],
    },
    {
      slug: "vigia-licitaciones",
      name: "Búsqueda de licitaciones",
      days: "De lunes a viernes",
      time: "07:30",
      wakes: ["oportunidades"],
      description: "Busca licitaciones nuevas y separa las que cumplen los requisitos.",
      asked: "De lunes a viernes a las 7:30 busca licitaciones nuevas y sepárame las que cumplen los requisitos",
      ran: lastRun("07:30", true, now),
      report: "A las 07:30 he buscado licitaciones: 5 nuevas, 3 cumplen los requisitos.",
      link: ["Ver Oportunidades", "/apps/oportunidades"],
    },
    {
      slug: "vigia-pedidos",
      name: "Revisión de pedidos",
      days: "Cada día",
      time: "08:00",
      wakes: ["pedidos"],
      description: "Revisa los pedidos del día y prepara su envío al ERP.",
      asked: "Cada día a las 8 revisa los pedidos y prepáralos para el ERP",
      ran: lastRun("08:00", false, now),
      report: "A las 08:00 he revisado con Obe · Pedidos los 48 pedidos del día.",
      link: ["Ver Histórico", "/apps/pedidos/historico"],
    },
    {
      slug: "vigia-reuniones",
      name: "Resumen de reuniones",
      days: "De lunes a viernes",
      time: "17:00",
      wakes: ["reuniones"],
      description: "Resume las reuniones del día con sus acuerdos y próximos pasos.",
      asked: "De lunes a viernes a las 17:00 resume las reuniones del día",
      ran: lastRun("17:00", true, now),
      report: "A las 17:00 he resumido 2 reuniones con Obe · Reuniones.",
      link: ["Ver Reuniones", "/apps/reuniones"],
    },
    {
      slug: "vigia-pendientes",
      name: "Revisar mis pendientes",
      days: "De lunes a viernes",
      time: "Cada 30 min, de 08:00 a 19:00",
      wakes: [],
      description: "Revisa recordatorios, aprobaciones y agenda, y solo te avisa si algo necesita tu atención.",
      asked: "Crea una rutina que revise mis pendientes cada 30 min de lunes a viernes, de 8 a 19, y solo me avise si algo necesita mi atención",
      ran: inHours ? slot : lastRun("19:00", true, now),
      report: `Nada nuevo desde la última vez. Siguen ${decisions.length} decisiones pendientes en Inicio.`,
      link: ["Ver en Inicio", "/"],
    },
  ];
  const bots = await db
    .insert(s.apps)
    .values(
      routines.map((r, i) => ({
        slug: r.slug,
        name: r.name,
        kind: "vigia",
        description: r.description,
        routineTime: r.time,
        routineDays: r.days,
        routineStatus: "activa",
        wakes: r.wakes,
        screenshot: "",
        sort: 10 + i,
      })),
    )
    .returning();
  const watched = await db
    .insert(s.sessions)
    .values(
      routines.map((r, i) => ({ appId: bots[i].id, title: r.name, createdAt: at(-7, `09:1${i}`), updatedAt: r.ran })),
    )
    .returning();
  await db.insert(s.messages).values(
    routines.flatMap((r, i) => {
      const sessionId = watched[i].id;
      const created = watched[i].createdAt;
      const confirmed = new Date(created.getTime() + 60_000);
      return [
        { sessionId, author: "user", body: r.asked, createdAt: created },
        {
          sessionId,
          author: "agent",
          body: "Esta es la rutina que propongo. Pulsa «Crear rutina» para ponerla en marcha; la hora, los días, pausarla o borrarla se cambian escribiéndome aquí.",
          output: { app: "vigia", record: String(bots[i].id) },
          createdAt: created,
        },
        { sessionId, author: "agent", body: "Hecho: la rutina está en marcha.", createdAt: confirmed },
        { sessionId, author: "agent", body: r.report, linkLabel: r.link[0], linkHref: r.link[1], createdAt: r.ran },
      ];
    }),
  );

  /* Ajustes */
  await db.insert(s.connections).values([
    { provider: "Gmail", connected: true, toolName: "Buscar mensajes", sort: 0 },
    { provider: "Google Drive", connected: true, toolName: "Buscar documentos", sort: 1 },
    { provider: "Google Calendar", connected: false, toolName: "Consultar eventos", sort: 2 },
    { provider: "Microsoft Excel", connected: false, toolName: "Leer hojas", sort: 3 },
  ]);
  await db.insert(s.memories).values([
    { body: "Preparar los pedidos antes de las 09:00" },
    { body: "Usar el castellano para los resúmenes" },
  ]);
  await db.insert(s.variables).values([{ name: "MONEDA" }, { name: "IDIOMA" }]);

  const month = ["12.60", "6.35", "2.60", "1.50", "2.30"];
  const week = ["3.80", "2.10", "0.70", "0.50", "0.90"];
  await db.insert(s.aiUsage).values(
    ["Pedidos", "Oportunidades", "Correos", "Reuniones", "General"].flatMap((department, i) => [
      { department, period: "month", amount: month[i] },
      { department, period: "week", amount: week[i] },
    ]),
  );

  await db.insert(s.documents).values([
    { name: "Catálogo de producto.pdf", area: "Operaciones" },
    { name: "Tarifas de diciembre.xlsx", area: "Comercial" },
    { name: "Condiciones de entrega.pdf", area: "Administración" },
  ]);

  await db.insert(s.activity).values([
    { source: "Oportunidades", message: "5 licitaciones nuevas. 3 cumplen los requisitos.", at: at(0, "07:30") },
    { source: "Pedidos", message: "48 pedidos revisados.", at: at(0, "08:00") },
    { source: "Correos", message: "6 correos de esta noche repartidos entre Pedidos y Oportunidades.", at: at(0, "08:00") },
    { source: "Obe", message: "Resumen de 2 reuniones.", at: at(-1, "17:00") },
  ]);
}
