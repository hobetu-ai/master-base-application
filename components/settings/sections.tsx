import Link from "next/link";
import type { ReactNode } from "react";
import {
  addArea,
  addMemory,
  addVariable,
  inviteMember,
  removeMemory,
  removeVariable,
  resetDemo,
  setAgentField,
  setAreaOwner,
  setConnectionField,
  setMemberRole,
  setRoutineField,
  setSetting,
  updateConnection,
  updateRoutine,
} from "@/lib/actions";
import {
  getActivity,
  getAgent,
  getAgents,
  getApps,
  getSystems,
  getAreas,
  getConnections,
  getDocuments,
  getMembers,
  getMemories,
  getSettings,
  getUsage,
  getVariables,
} from "@/lib/data";
import { dollars, relative } from "@/lib/format";
import { availableSections, sectionByKey, type SectionKey, type Settings } from "@/lib/settings-config";
import { AgentAvatar } from "../avatar";
import { ActionButton } from "../client/action-button";
import { FieldControl, SelectControl, SwitchControl, TextAreaControl } from "../client/controls";
import { PromptForm } from "../client/forms";
import { CloseButton, ModalTrigger } from "../client/modal";
import { RotateCcw } from "../icons";
import { Box, Fold, Hint, LineLink, Pref } from "../ui";
import { BackToMenu } from "./back-to-menu";
import { SimButton } from "./settings-nav";

const str = (s: Settings, k: string) => String(s[k] ?? "");
const bool = (s: Settings, k: string) => Boolean(s[k]);
const isAdmin = (s: Settings) => s.rol === "Administrador" || s.rol === "Operador";

/* Shared bits */

function Demo({ title, desc, action, text }: { title: string; desc: string; action: string; text: string }) {
  return (
    <Pref title={title} desc={desc}>
      <ModalTrigger className="basic" title={title} label={action}>
        <p>{text}</p>
        <Hint>Simulación local. No se envían solicitudes ni se modifica ningún dato real.</Hint>
        <CloseButton />
      </ModalTrigger>
    </Pref>
  );
}

function AddButton({
  label,
  title,
  placeholder,
  action,
}: {
  label: string;
  title: string;
  placeholder: string;
  action: (v: string) => Promise<unknown>;
}) {
  return (
    <ModalTrigger className="basic" title={title} label={label}>
      <PromptForm action={action} placeholder={placeholder} submit="Añadir" flash="Añadido" />
    </ModalTrigger>
  );
}

const set = (k: string) => setSetting.bind(null, k);

/* Sections */

function Preferencias({ s }: { s: Settings }) {
  return (
    <>
      <Box title="Apariencia">
        <SelectControl
          title="Idioma"
          desc="La demo se muestra en castellano."
          options={["Español", "Euskara", "English"]}
          value={str(s, "idioma")}
          action={set("idioma")}
        />
        <SelectControl title="Tema" options={["Claro", "Oscuro", "Sistema"]} value={str(s, "tema")} action={set("tema")} />
      </Box>
      <Box title="Obe vigía">
        <SwitchControl
          title="Revisar mis pendientes"
          desc="Obe revisa recordatorios, aprobaciones y agenda. Solo te avisa si algo requiere atención."
          value={bool(s, "vigia")}
          action={set("vigia")}
        />
        <Fold title="Ajustar horario y avisos">
          <SelectControl title="Cada cuánto mira" options={["30 min", "15 min", "60 min"]} value={str(s, "freq")} action={set("freq")} />
          <FieldControl title="Desde las" type="time" value={str(s, "desde")} action={set("desde")} />
          <FieldControl title="Hasta las" type="time" value={str(s, "hasta")} action={set("hasta")} />
          <SwitchControl title="Solo días laborables" value={bool(s, "labor")} action={set("labor")} />
          <SwitchControl title="Solo lo urgente" value={bool(s, "urg")} action={set("urg")} />
          <SelectControl title="Zona horaria" options={["Europa / Madrid", "UTC"]} value={str(s, "tz")} action={set("tz")} />
          <FieldControl title="Avisos como máximo al día" value={str(s, "max")} action={set("max")} />
        </Fold>
      </Box>
      <Box title="Avisos en el móvil">
        <SwitchControl title="Recibir avisos" desc="Decisiones y recordatorios importantes." value={bool(s, "push")} action={set("push")} />
      </Box>
      <Box title="Accesos rápidos">
        <Pref title="Agentes" desc="Instrucciones, apps y rutinas">
          <Link href="/ajustes/agentes/obe" className="basic">
            Configurar
          </Link>
        </Pref>
        <Pref title="Memoria" desc="Qué recuerda obe sobre ti">
          <Link href="/ajustes/memoria" className="basic">
            Revisar
          </Link>
        </Pref>
      </Box>
    </>
  );
}

async function Conexiones() {
  const connections = await getConnections();
  return (
    <>
      <Box title="Tus conexiones">
        {connections.map((c) => (
          <div key={c.id}>
            <Pref
              title={c.provider}
              desc={
                c.connected ? (
                  <>
                    <span className="dot" />
                    Conectada
                  </>
                ) : (
                  "Sin conectar"
                )
              }
            >
              <ActionButton
                action={updateConnection.bind(null, c.id, { connected: !c.connected })}
                flash={c.connected ? `${c.provider} desconectado` : `${c.provider} conectado (simulado)`}
              >
                {c.connected ? "Desconectar" : "Conectar"}
              </ActionButton>
            </Pref>
            {c.connected && (
              <Fold title={`Herramientas de ${c.provider}`}>
                <SelectControl
                  title="Acceso"
                  options={["Solo lectura", "Preguntar antes", "Bloqueado"]}
                  value={c.permission}
                  action={setConnectionField.bind(null, c.id, "permission")}
                />
                <SwitchControl title={c.toolName} value={c.toolEnabled} action={setConnectionField.bind(null, c.id, "toolEnabled")} />
              </Fold>
            )}
          </div>
        ))}
      </Box>
      <Box title="Otras herramientas">
        <Demo
          title="Base de datos"
          desc="Acceso de red y orígenes permitidos"
          action="Ver red"
          text="Solo las redes aprobadas pueden consultar esta conexión."
        />
      </Box>
    </>
  );
}

function Privacidad({ s }: { s: Settings }) {
  return (
    <>
      <Box title="Tus datos">
        <Demo
          title="Descargar mis datos"
          desc="Conversaciones, memoria, notas de voz y reuniones"
          action="Ver formatos"
          text="La exportación reúne archivos JSON, CSV y texto."
        />
        <Demo
          title="Eliminar mis datos"
          desc="La empresa valida la solicitud antes de que obe la verifique."
          action="Ver alcance"
          text="Se eliminarían los datos personales. Los documentos compartidos seguirían en la empresa."
        />
      </Box>
      {isAdmin(s) && (
        <Box title="Datos de la empresa">
          <Pref title="Solicitudes de personas de tu empresa" desc="No hay solicitudes pendientes." />
        </Box>
      )}
    </>
  );
}

async function Personas({ s }: { s: Settings }) {
  const members = await getMembers();
  return (
    <>
      <Box title="Miembros">
        {members.map((m) =>
          !m.isCurrent && isAdmin(s) ? (
            <SelectControl
              key={m.id}
              title={m.name}
              desc={m.invited ? "Invitación enviada" : m.email}
              options={["Miembro", "Administrador"]}
              value={m.role}
              action={setMemberRole.bind(null, m.id)}
            />
          ) : (
            <Pref key={m.id} title={m.name} desc={m.isCurrent ? `Tu cuenta / ${m.role}` : m.role} />
          ),
        )}
      </Box>
      {isAdmin(s) && (
        <AddButton label="Invitar a una persona" title="Invitar a una persona" placeholder="Correo electrónico" action={inviteMember} />
      )}
    </>
  );
}

async function Areas() {
  const [areas, members] = await Promise.all([getAreas(), getMembers()]);
  const names = members.filter((m) => !m.invited).map((m) => m.name);
  return (
    <>
      <Box title="Áreas de la empresa">
        {areas.map((a) => (
          <Fold key={a.id} title={a.name}>
            <SelectControl
              title="Responsable"
              options={names.includes(a.owner) ? names : [a.owner, ...names]}
              value={a.owner}
              action={setAreaOwner.bind(null, a.id)}
            />
          </Fold>
        ))}
      </Box>
      <AddButton label="Crear área" title="Nueva área" placeholder="Nombre del área" action={addArea} />
    </>
  );
}

async function Costes({ s }: { s: Settings }) {
  const week = s.periodo === "Últimos 7 días";
  const usage = await getUsage(week ? "week" : "month");
  const factor = isAdmin(s) && s.zona === "Empresa" ? 3 : 1;
  const sum = usage.reduce((t, u) => t + u.amount, 0);
  return (
    <>
      <Box title="Consumo de IA">
        <SelectControl title="Periodo" options={["Este mes", "Últimos 7 días"]} value={str(s, "periodo")} action={set("periodo")} />
        {isAdmin(s) && <SelectControl title="Alcance" options={["Personal", "Empresa"]} value={str(s, "zona")} action={set("zona")} />}
        <Pref title="Total estimado" desc="Datos de ejemplo">
          <h3>{dollars(sum * factor)}</h3>
        </Pref>
      </Box>
      <Box title="Por departamento">
        {usage.map((u) => (
          <Pref
            key={u.department}
            title={u.department}
            desc={
              <div className="progress">
                <div style={{ width: `${(u.amount * 100) / sum}%` }} />
              </div>
            }
          >
            {dollars(u.amount * factor)}
          </Pref>
        ))}
      </Box>
    </>
  );
}

async function AgentesPlataforma() {
  const agents = await getAgents();
  return (
    <Box title="Plantillas de plataforma">
      {agents.map((a) => (
        <SwitchControl
          key={a.id}
          title={a.name}
          desc={a.role}
          value={a.templateEnabled}
          action={setAgentField.bind(null, a.id, "templateEnabled")}
        />
      ))}
    </Box>
  );
}

function Modelos({ s }: { s: Settings }) {
  return (
    <>
      <Box title="Cuentas de IA">
        <Pref title="Cuenta de la empresa" desc="Disponible para las automatizaciones" />
        <Demo
          title="Cuenta personal"
          desc="Claves de API y suscripciones"
          action="Ver opciones"
          text="En obe puedes asociar una cuenta de IA. La demo no recoge claves."
        />
      </Box>
      {isAdmin(s) && (
        <Box title="Modelo de IA por defecto">
          <SelectControl
            title="Modelo"
            desc="Para las nuevas automatizaciones de la empresa."
            options={["Claude Sonnet", "GPT", "Gemini"]}
            value={str(s, "model")}
            action={set("model")}
          />
          <SelectControl title="Idioma de los resúmenes" options={["Español", "Euskara", "English"]} value={str(s, "lang")} action={set("lang")} />
          <FieldControl title="Parar lo que cueste más de (USD)" value={str(s, "cost")} action={set("cost")} />
        </Box>
      )}
    </>
  );
}

async function Habilidades() {
  const agents = await getAgents();
  return (
    <Box title="Mis habilidades">
      {agents.map((a) => (
        <LineLink
          key={a.id}
          href={`/ajustes/agentes/${a.slug}`}
          icon={<AgentAvatar avatar={a.avatar} />}
          title={a.skill}
          sub={`Configurar en ${a.name}`}
        />
      ))}
    </Box>
  );
}

async function Memoria({ s }: { s: Settings }) {
  const [memories, agents] = await Promise.all([getMemories(), getAgents()]);
  const direct = s.mode === "Escritura directa";
  return (
    <>
      <Box title="Tu memoria">
        {memories.map((m) => (
          <Pref key={m.id} title={m.body} desc="Personal">
            <ActionButton action={removeMemory.bind(null, m.id)} flash="Recuerdo olvidado">
              Olvidar
            </ActionButton>
          </Pref>
        ))}
        <Pref title="Nuevo dato" desc="Se guarda en la base de datos de la demo.">
          <AddButton label="Añadir" title="Añadir recuerdo" placeholder="Escribe aquí" action={addMemory} />
        </Pref>
      </Box>
      <Box title="Modo de edición">
        <SelectControl
          title="Cambios en mi memoria"
          options={["Proponer cambios", "Escritura directa"]}
          value={str(s, "mode")}
          action={set("mode")}
        />
      </Box>
      <Box title="Qué puede hacer cada agente">
        {agents.map((a) => (
          <SelectControl
            key={a.id}
            title={a.name}
            desc={direct ? undefined : "El modo general exige revisión."}
            options={["Proponer", "Automático"]}
            value={a.autonomy}
            action={setAgentField.bind(null, a.id, "autonomy")}
          />
        ))}
      </Box>
      {s.rol !== "Miembro" && (
        <Box title="Conocimiento compartido">
          <Pref title="Cerebro" desc="Información del equipo">
            <Link href="/ajustes/cerebro" className="basic">
              Abrir
            </Link>
          </Pref>
        </Box>
      )}
    </>
  );
}

async function Variables() {
  const vars = await getVariables();
  return (
    <>
      <Box title="Variables personales">
        {vars.map((v) => (
          <Pref key={v.id} title={v.name} desc="Valor oculto">
            <ActionButton action={removeVariable.bind(null, v.id)} flash="Variable eliminada">
              Quitar
            </ActionButton>
          </Pref>
        ))}
      </Box>
      <AddButton label="Añadir variable" title="Nueva variable" placeholder="Nombre, sin valor ni clave" action={addVariable} />
    </>
  );
}

function Transcripcion({ s }: { s: Settings }) {
  return (
    <Box title="Transcripción local">
      <SwitchControl
        title="Transcribir en este ordenador"
        desc="Solo en la aplicación de escritorio."
        value={bool(s, "audio")}
        action={set("audio")}
      />
      <SelectControl title="Idioma" options={["Automático", "Español", "English"]} value={str(s, "audiolang")} action={set("audiolang")} />
    </Box>
  );
}

function Ordenador({ s }: { s: Settings }) {
  return (
    <Box title="Acceso local">
      <SwitchControl
        title="Permitir el uso del ordenador"
        desc="Simulado. La demo no accede al dispositivo."
        value={bool(s, "host")}
        action={set("host")}
      />
      <Demo
        title="Carpetas permitidas"
        desc="Documentos de prueba"
        action="Revisar"
        text="La carpeta de ejemplo contiene el catálogo y las tarifas."
      />
    </Box>
  );
}

function Cerebro({ s }: { s: Settings }) {
  return (
    <Box title="Conocimiento del área">
      <SelectControl title="Área" options={["Operaciones", "Comercial", "Administración"]} value={str(s, "team")} action={set("team")} />
      <Pref title="Aprendizajes" desc="Las entregas con dos destinos requieren revisión." />
      <Pref title="Fuentes" desc="Documentos compartidos y propuestas">
        <Link href="/ajustes/documentos" className="basic">
          Abrir documentos
        </Link>
      </Pref>
    </Box>
  );
}

async function Documentos() {
  const docs = await getDocuments();
  return (
    <>
      <Box title="Documentos">
        {docs.map((d) => (
          <Demo
            key={d.id}
            title={d.name}
            desc={d.area}
            action="Ver ficha"
            text={`Documento de ejemplo disponible para consulta en el área de ${d.area}.`}
          />
        ))}
      </Box>
      <Box title="Peticiones y propuestas">
        <Pref title="Sin revisiones pendientes" desc="Las propuestas del equipo aparecerán aquí." />
      </Box>
    </>
  );
}

async function Avanzado({ s }: { s: Settings }) {
  const activity = await getActivity();
  return (
    <>
      {isAdmin(s) && (
        <>
          <Box title="Correo">
            <Pref title="Dominios permitidos" desc="ejemplo.com" />
            <FieldControl title="Máximo de destinatarios" value={str(s, "limit")} action={set("limit")} />
          </Box>
          <Box title="Acciones">
            <SwitchControl title="Pedir confirmación antes de enviar correo" value={bool(s, "approval")} action={set("approval")} />
          </Box>
        </>
      )}
      <Box title="Registros y diagnóstico">
        <Fold title="Actividad reciente">
          {activity.map((a) => (
            <Pref key={a.id} title={`${relative(a.at)} / ${a.source}`} desc={a.message} />
          ))}
        </Fold>
        <Demo
          title="Diagnóstico"
          desc="Entorno de demostración"
          action="Consultar"
          text="La demo está desconectada de todos los servicios externos. Los datos viven en la base de datos local."
        />
        <Pref title="Restablecer demo" desc="Vuelve a cargar los datos de ejemplo de hoy.">
          <ActionButton action={resetDemo} flash="Demo restablecida">
            <RotateCcw size={15} />
            Restablecer
          </ActionButton>
        </Pref>
      </Box>
    </>
  );
}

function Desarrolladores() {
  return (
    <>
      <Box title="Programas externos">
        <Demo
          title="Códigos personales"
          desc="Sin códigos activos"
          action="Ver alcance"
          text="Los códigos permiten conectar programas externos a obe. No se genera ningún código en esta vista."
        />
      </Box>
      <Box title="Servidores MCP">
        <Demo
          title="Herramientas externas"
          desc="Sin servidores configurados"
          action="Ver detalle"
          text="Aquí se revisarían el servidor y las herramientas que ofrece."
        />
      </Box>
    </>
  );
}

/* Agent configuration (/ajustes/agentes/[agent]) */

async function AgentConfig({ slug, s }: { slug: string; s: Settings }) {
  const [agent, apps, connections, systems] = await Promise.all([getAgent(slug), getApps(), getConnections(), getSystems()]);
  // A department's routine: when its bot runs on its own, and a fold to change it.
  const routine = (app: (typeof apps)[number]) => (
    <div key={app.id}>
      <Pref
        title={`Obe · ${app.name}`}
        desc={`${app.routineName} a las ${app.routineTime} / ${app.routinePaused ? "En pausa" : app.routineDays}`}
      >
        <ActionButton
          action={updateRoutine.bind(null, app.id, { paused: !app.routinePaused })}
          flash={app.routinePaused ? "Rutina reanudada" : "Rutina en pausa"}
        >
          {app.routinePaused ? "Reanudar" : "Pausar"}
        </ActionButton>
      </Pref>
      <Fold title={`Editar la rutina de ${app.name}`}>
        <FieldControl
          title="Hora de ejecución"
          type="time"
          value={app.routineTime}
          action={setRoutineField.bind(null, app.id, "time")}
        />
        <SelectControl
          title="Frecuencia"
          options={["Cada día", "De lunes a viernes", "Cada lunes"]}
          value={app.routineDays}
          action={setRoutineField.bind(null, app.id, "days")}
        />
      </Fold>
    </div>
  );
  if (!agent) return <p className="empty">Agente no encontrado.</p>;

  return (
    <>
      <div className="row" style={{ marginTop: 22 }}>
        <AgentAvatar avatar={agent.avatar} size={43} />
        <div className="grow">
          <h2 style={{ margin: 0 }}>{agent.name}</h2>
          <small>{agent.role}</small>
        </div>
        <Link href="/obe" className="basic">
          Abrir chat
        </Link>
      </div>
      <Box title="Qué hace">
        <TextAreaControl
          key={agent.id}
          label="Instrucciones"
          value={agent.instructions}
          note="Las instrucciones se guardan al salir del campo."
          action={setAgentField.bind(null, agent.id, "instructions")}
        />
      </Box>
      <Box title="Cómo lo hace">
        <SwitchControl
          title={agent.skill}
          desc="Habilidad asignada"
          value={agent.skillEnabled}
          action={setAgentField.bind(null, agent.id, "skillEnabled")}
        />
        <SelectControl
          title="Pedir ayuda"
          options={["Si hay dudas", "Antes de cada acción", "Solo si falla"]}
          value={agent.helpRule}
          action={setAgentField.bind(null, agent.id, "helpRule")}
        />
        <Pref title="Decisiones" desc={`${agent.pending} pendientes`}>
          <Link href="/obe" className="basic">
            Ver conversaciones
          </Link>
        </Pref>
      </Box>
      <Box title="Bots de proceso">{apps.filter((a) => a.kind === "proceso").map(routine)}</Box>
      <Box title="Bots de sistema">
        {apps.filter((a) => a.kind === "sistema").map(routine)}
        {systems.map((name) => (
          <Pref key={name} title={`Obe · ${name}`} desc="Escribe en el sistema lo que decides en Inicio" />
        ))}
      </Box>
      <Box title="Con qué">
        {connections
          .filter((c) => c.connected)
          .map((c) => (
            <SwitchControl
              key={c.id}
              title={c.provider}
              desc={c.permission}
              value={s[`agent${agent.id}tool${c.id}`] !== false}
              action={set(`agent${agent.id}tool${c.id}`)}
            />
          ))}
        <Pref title="Herramientas" desc="Los permisos se gestionan por conexión.">
          <Link href="/ajustes/conexiones" className="basic">
            Conexiones
          </Link>
        </Pref>
      </Box>
      <Box title="Quién lo usa">
        <SelectControl
          title="Visibilidad"
          desc="Compartir requiere revisión de un administrador."
          options={["Solo yo", "Un área", "Toda la empresa"]}
          value={agent.visibility}
          action={setAgentField.bind(null, agent.id, "visibility")}
        />
      </Box>
    </>
  );
}

/* Page */

export async function SettingsPage({ section, agentSlug }: { section: string; agentSlug?: string }) {
  const s = await getSettings();
  const meta = sectionByKey(section);
  const allowed = meta && availableSections(str(s, "rol"), str(s, "dispositivo")).includes(meta.key);

  let body: ReactNode;
  if (!meta) body = <p className="empty">Este apartado no existe.</p>;
  else if (!allowed) body = <Hint>Este apartado no está disponible para el perfil {str(s, "rol")} en {str(s, "dispositivo")}.</Hint>;
  else {
    const map: Record<SectionKey, () => ReactNode> = {
      preferencias: () => <Preferencias s={s} />,
      conexiones: () => <Conexiones />,
      privacidad: () => <Privacidad s={s} />,
      personas: () => <Personas s={s} />,
      areas: () => <Areas />,
      costes: () => <Costes s={s} />,
      "agentes-plataforma": () => <AgentesPlataforma />,
      modelos: () => <Modelos s={s} />,
      agentes: () => <AgentConfig slug={agentSlug ?? "obe"} s={s} />,
      habilidades: () => <Habilidades />,
      memoria: () => <Memoria s={s} />,
      variables: () => <Variables />,
      transcripcion: () => <Transcripcion s={s} />,
      ordenador: () => <Ordenador s={s} />,
      cerebro: () => <Cerebro s={s} />,
      documentos: () => <Documentos />,
      avanzado: () => <Avanzado s={s} />,
      desarrolladores: () => <Desarrolladores />,
    };
    body = map[meta.key]();
  }

  return (
    <section className="prefs">
      <BackToMenu />
      <div className="row between wrap">
        <h1>{meta?.label ?? "Ajustes"}</h1>
        <SimButton rol={str(s, "rol")} dispositivo={str(s, "dispositivo")} compact />
      </div>
      <p className="muted">{meta?.hint}</p>
      {body}
      <p className="label" style={{ marginTop: 24 }}>
        Vista de prueba. Los cambios se guardan en la base de datos de la demo.
      </p>
    </section>
  );
}
