import { sql } from "drizzle-orm";
import type { DB } from "./index";
import * as s from "./schema";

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
  "initiatives",
  "tasks",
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

function at(dayOffset: number, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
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

  /* Apps: each one is a department behind Obe */
  const [appPedidos, appOportunidades, appEmails] = await db
    .insert(s.apps)
    .values([
      {
        slug: "pedidos",
        name: "Pedidos",
        description: "Revisa pedidos y prepara su envío al ERP.",
        routineName: "Revisión de pedidos",
        routineTime: "08:00",
        pinned: true,
        screenshot: "/shots/pedidos.png",
        sort: 0,
      },
      {
        slug: "oportunidades",
        name: "Oportunidades",
        description: "Consulta licitaciones y sus plazos.",
        routineName: "Búsqueda de licitaciones",
        routineTime: "07:30",
        screenshot: "/shots/oportunidades.png",
        sort: 1,
      },
      {
        slug: "emails",
        name: "Emails y reuniones",
        description: "Encuentra correos y acuerdos de reuniones.",
        routineName: "Resumen de reuniones",
        routineTime: "17:00",
        screenshot: "/shots/emails.png",
        sort: 2,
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
      status: special ? "por_revisar" : "preparado",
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
        designation: j === 1 ? "Junta 40 mm / Por revisar" : concept,
        highlight: j === 1,
      };
    }),
  );

  /* Oportunidades */
  const tenders = await db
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

  /* Decisiones */
  const decisions = await db
    .insert(s.decisions)
    .values([
      {
        appId: appPedidos.id,
        recordKind: "order",
        recordId: orders[0].id,
        recordHref: "/apps/pedidos/4582",
        effect: "delivery_address",
        title: "Pedido 4582",
        question: "¿Qué dirección de entrega utilizo?",
        context:
          "El PDF indica Bilbao, pero el cliente tiene dos destinos. En el último pedido usaste el almacén de Zorrotza. ¿Repito ese destino?",
        optionA: "Almacén de Zorrotza",
        optionB: "Oficina de Deusto",
        counterparty: "Norte Industrial",
        amountLabel: "1.840,00 €",
        followUp: "El pedido anterior, el 4521, se entregó en Zorrotza. El PDF de hoy solo especifica la ciudad.",
      },
      {
        appId: appPedidos.id,
        recordKind: "order",
        recordId: orders[1].id,
        recordHref: "/apps/pedidos/4587",
        effect: "line_material",
        title: "Pedido 4587",
        question: "Falta la referencia de una pieza",
        context: "El cliente pide 20 unidades de la junta de 40 mm. El catálogo incluye dos materiales. ¿Cuál preparo?",
        optionA: "Caucho",
        optionB: "Silicona",
        counterparty: "Talleres Ibaizabal",
        amountLabel: "360,00 €",
        followUp: "En los seis últimos pedidos de Talleres Ibaizabal, la junta de 40 mm fue de caucho.",
      },
      {
        appId: appOportunidades.id,
        recordKind: "tender",
        recordId: tenders[0].id,
        recordHref: "/apps/oportunidades/278",
        effect: "tender",
        title: "Licitación 278",
        question: "¿Preparo la oferta de mantenimiento?",
        context: "El plazo vence el viernes. Cumplimos los requisitos técnicos. ¿Preparo un borrador?",
        optionA: "Preparar borrador",
        optionB: "Descartar",
        counterparty: "Puerto del Norte",
        amountLabel: "42.000 €",
        followUp: "El pliego pide dos técnicos certificados y respuesta en 24 horas. El equipo cumple ambos requisitos.",
      },
      {
        appId: appOportunidades.id,
        recordKind: "tender",
        recordId: tenders[1].id,
        recordHref: "/apps/oportunidades/281",
        effect: "tender",
        title: "Licitación 281",
        question: "Revisar el plazo de suministro",
        context: "El pliego exige entregar en 10 días. Nuestro plazo habitual es de 14. ¿Consulto disponibilidad?",
        optionA: "Preparar consulta",
        optionB: "Descartar",
        counterparty: "Aguas del Valle",
        amountLabel: "18.900 €",
        followUp: "Aceros del Sur suele confirmar stock en el día. Con su respuesta sabremos si llegamos a los 10 días.",
      },
      {
        appId: appOportunidades.id,
        recordKind: "tender",
        recordId: tenders[2].id,
        recordHref: "/apps/oportunidades/285",
        effect: "tender",
        title: "Licitación 285",
        question: "Confirmar el lote de interés",
        context: "Podemos presentarnos al lote de bombas o al de repuestos. ¿Cuál te interesa?",
        optionA: "Bombas",
        optionB: "Repuestos",
        counterparty: "Servicios Urbanos",
        amountLabel: "12.600 €",
        followUp: "El lote de bombas suma 8.400 € y el de repuestos 4.200 €. En bombas tenemos más referencias parecidas.",
      },
    ])
    .returning();

  /* Conversaciones con Obe, archivadas por departamento */
  const DECISION_TITLES = [
    "Pedido 4582: dirección de entrega",
    "Pedido 4587: material de la junta",
    "Licitación 278: oferta de mantenimiento",
    "Licitación 281: plazo de suministro",
    "Licitación 285: lote de interés",
  ];
  const asked = await db
    .insert(s.sessions)
    .values(
      decisions.map((d, i) => {
        const when = at(0, d.appId === appPedidos.id ? "08:00" : "07:30");
        return { appId: d.appId, title: DECISION_TITLES[i], decisionId: d.id, createdAt: when, updatedAt: when };
      }),
    )
    .returning();
  await db
    .insert(s.messages)
    .values(decisions.map((d, i) => ({ sessionId: asked[i].id, author: "agent", body: d.context, createdAt: asked[i].createdAt })));

  const [general, hoyPedidos, hoyLicitaciones, reuniones, izar, compras] = await db
    .insert(s.sessions)
    .values([
      { appId: null, title: "Resumen del día", createdAt: at(0, "08:05"), updatedAt: at(0, "08:05") },
      { appId: appPedidos.id, title: "Pedidos de esta mañana", createdAt: at(0, "08:01"), updatedAt: at(0, "08:01") },
      { appId: appOportunidades.id, title: "Licitaciones de hoy", createdAt: at(0, "07:31"), updatedAt: at(0, "07:31") },
      { appId: appEmails.id, title: "Acuerdos de ayer", createdAt: at(-1, "17:00"), updatedAt: at(-1, "17:00") },
      { appId: appPedidos.id, title: "Pedidos de Mecanizados Izar", createdAt: at(-1, "11:20"), updatedAt: at(-1, "11:21") },
      { appId: null, title: "Preparar la reunión con compras", createdAt: at(-2, "16:40"), updatedAt: at(-2, "16:41") },
    ])
    .returning();

  await db.insert(s.messages).values([
    {
      sessionId: general.id,
      author: "agent",
      kind: "briefing",
      body: `Buenos días, ${firstName}. Hay dos pedidos y tres licitaciones esperando tu decisión. Te he dejado cada pregunta en su carpeta.`,
      linkLabel: "Ver la primera",
      linkHref: `/obe/${asked[0].id}`,
      createdAt: at(0, "08:05"),
    },
    {
      sessionId: hoyPedidos.id,
      author: "agent",
      kind: "briefing",
      body: "He revisado los 48 pedidos de esta mañana. He dejado 46 preparados para el ERP. Necesito que me ayudes con los dos restantes.",
      linkLabel: "Ver la primera pregunta",
      linkHref: `/obe/${asked[0].id}`,
      createdAt: at(0, "08:01"),
    },
    {
      sessionId: hoyLicitaciones.id,
      author: "agent",
      kind: "briefing",
      body: "He revisado las licitaciones de esta mañana y seleccionado tres para que valores si seguimos adelante.",
      linkLabel: "Abrir Oportunidades",
      linkHref: "/apps/oportunidades",
      createdAt: at(0, "07:31"),
    },
    {
      sessionId: reuniones.id,
      author: "agent",
      kind: "briefing",
      body: "He reunido los acuerdos de las dos reuniones de ayer. Compras y operaciones quedaron en responder a los proveedores antes del viernes.",
      linkLabel: "Abrir Emails y reuniones",
      linkHref: "/apps/emails/reuniones",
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
      body: "Te propongo tres puntos: plazos de los proveedores, stock de juntas de 40 mm y entregas de Norte Industrial. Lo he añadido a tus tareas.",
      createdAt: at(-2, "16:41"),
    },
  ]);

  /* Emails y reuniones */
  await db.insert(s.inboxItems).values([
    {
      kind: "email",
      title: "Nueva propuesta de suministro",
      subtitle: "Laura Aguirre, Norte Industrial",
      body: "Te propongo dos entregas para el próximo mes. ¿Nos confirmas las fechas?",
      summary: "Laura propone dos entregas para el próximo mes y solicita confirmación de las fechas.",
      receivedAt: at(0, "09:42"),
      showOnHome: true,
    },
    {
      kind: "email",
      title: "Pedido 4582",
      subtitle: "Norte Industrial",
      body: "Adjuntamos el pedido con destino Bilbao.",
      summary: "Norte Industrial envía el pedido 4582 con destino Bilbao.",
      linkLabel: "Ver pedido 4582 →",
      linkHref: "/apps/pedidos/4582",
      receivedAt: at(0, "07:59"),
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
      showOnHome: true,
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

  /* Inicio */
  await db.insert(s.tasks).values([{ title: "Preparar la reunión con compras" }]);
  await db.insert(s.initiatives).values([
    { title: "Digitalización de pedidos", done: 3, total: 4, appId: appPedidos.id },
    { title: "Seguimiento de licitaciones", done: 2, total: 5, appId: appOportunidades.id },
  ]);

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

  const month = ["12.60", "6.35", "4.10", "2.30"];
  const week = ["3.80", "2.10", "1.20", "0.90"];
  await db.insert(s.aiUsage).values(
    ["Pedidos", "Oportunidades", "Emails y reuniones", "General"].flatMap((department, i) => [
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
    { source: "Obe", message: "Resumen de 2 reuniones.", at: at(-1, "17:00") },
  ]);
}
