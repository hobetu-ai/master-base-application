import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentAvatar } from "../avatar";
import { Conversation } from "../client/conversation";
import { DecisionOptions } from "../client/decision-options";
import { DraftReply } from "../client/draft-reply";
import { ArrowUpRight, LayoutGrid } from "../icons";
import { botLabel, getObe, getSession } from "@/lib/data";

/**
 * One conversation with Obe. When Obe opened it to ask for a decision, the options close it; when
 * the decision is a reply Obe drafted (an email with data missing), the draft itself does.
 */
export async function SessionChat({ id }: { id: number }) {
  const [session, obe] = await Promise.all([getSession(id), getObe()]);
  if (!session) notFound();
  const d = session.decision;
  const open = !!d && !d.resolution;
  const draft = d?.effect === "reply" && d.payload?.body ? d.payload : null;

  return (
    <>
      <div className="head row">
        <AgentAvatar avatar={obe.avatar} size={38} />
        <div className="grow">
          <h2>{session.title}</h2>
          <small>{session.departments.length ? `Obe · ${session.departments.join(" · ")}` : "Obe · General"}</small>
        </div>
        {session.app && session.app.kind !== "vigia" && (
          <Link href={`/apps/${session.app.slug}`} className="basic">
            <LayoutGrid size={15} />
            {session.app.name}
          </Link>
        )}
      </div>
      <Conversation
        key={session.id}
        sessionId={session.id}
        name={session.app ? `Obe · ${botLabel(session.app)}` : "Obe"}
        messages={
          d && draft
            ? // The draft goes under the department's first message, the one that introduces it
              // (after the Emails bot's hand-off, when the case came in by email).
              session.messages.map((m, i) =>
                i ===
                session.messages.findIndex(
                  (x) => x.author === "agent" && x.kind !== "route" && (!x.department || x.department === session.app?.name),
                )
                  ? {
                      ...m,
                      extra: (
                        <DraftReply
                          key={d.resolution ?? "open"}
                          id={d.id}
                          to={draft.to ?? d.counterparty}
                          subject={draft.subject ?? ""}
                          body={draft.body ?? ""}
                          sent={d.resolution}
                          skip={d.optionB}
                        />
                      ),
                    }
                  : m,
              )
            : session.messages
        }
        placeholder={open ? "Pregunta sobre esta decisión…" : "Escribe a Obe…"}
        before={
          d && (
            <div className="box pad white">
              <small>{d.counterparty}</small>
              <h3 style={{ margin: "5px 0" }}>{d.amountLabel}</h3>
              <Link href={d.recordHref} className="link">
                {d.recordKind === "email"
                  ? "Ver el correo"
                  : d.recordKind === "meeting"
                    ? "Ver la reunión"
                    : `Ver en ${session.app?.name ?? "la app"}`}
                <ArrowUpRight size={14} />
              </Link>
            </div>
          )
        }
        after={
          d &&
          (draft ? null : d.resolution ? (
            <p className="green">Resuelto / {d.resolution}</p>
          ) : (
            <DecisionOptions id={d.id} options={[d.optionA, d.optionB]} />
          ))
        }
      />
    </>
  );
}
