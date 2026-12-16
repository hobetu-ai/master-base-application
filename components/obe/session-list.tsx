import { getApps, getSessions } from "@/lib/data";
import { NavGroup } from "../client/nav-group";
import { NavLink } from "../client/nav-link";
import { Folder, SquarePen } from "../icons";

/**
 * Obe's conversations, like a chat app's history: one folder per department (mini-app), plus
 * General for conversations that are not about any of them yet. Obe files them itself; one about
 * two departments (an order and its email) shows in both folders.
 */
export async function SessionList() {
  const [sessions, apps] = await Promise.all([getSessions(), getApps()]);
  const folders = [
    ...apps.map((a) => ({ id: a.slug, title: a.name, items: sessions.filter((x) => x.appId === a.id || x.alsoIn.includes(a.id)) })),
    { id: "general", title: "General", items: sessions.filter((x) => !x.appId) },
  ].filter((f) => f.items.length);

  return (
    <>
      <NavLink href="/obe" className="newchat">
        <SquarePen size={16} />
        Nueva conversación
      </NavLink>
      {folders.map((f) => (
        <NavGroup
          key={f.id}
          id={`obe-${f.id}`}
          title={f.title}
          icon={<Folder size={14} />}
          match={f.items.map((x) => `/obe/${x.id}`)}
          badge={f.items.filter((x) => x.waiting).length}
        >
          {f.items.map((x) => (
            <NavLink key={x.id} href={`/obe/${x.id}`} className="session">
              <span className="grow">{x.title}</span>
              {x.waiting && <i className="dot" title="Espera tu decisión" />}
            </NavLink>
          ))}
        </NavGroup>
      ))}
    </>
  );
}
