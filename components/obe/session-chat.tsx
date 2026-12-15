import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentAvatar } from "../avatar";
import { Conversation } from "../client/conversation";
import { DecisionOptions } from "../client/decision-options";
import { ArrowUpRight, LayoutGrid } from "../icons";
import { getObe, getSession } from "@/lib/data";

/** One conversation with Obe. When Obe opened it to ask for a decision, the options close it. */
export async function SessionChat({ id }: { id: number }) {
  const [session, obe] = await Promise.all([getSession(id), getObe()]);
  if (!session) notFound();
  const d = session.decision;
  const open = !!d && !d.resolution;

  return (
    <>
      <div className="head row">
        <AgentAvatar avatar={obe.avatar} size={38} />
        <div className="grow">
          <h2>{session.title}</h2>
          <small>{session.app ? `Obe · ${session.app.name}` : "Obe · General"}</small>
        </div>
        {session.app && (
          <Link href={`/apps/${session.app.slug}`} className="basic">
            <LayoutGrid size={15} />
            {session.app.name}
          </Link>
        )}
      </div>
      <Conversation
        key={session.id}
        sessionId={session.id}
        name={session.app ? `Obe · ${session.app.name}` : "Obe"}
        messages={session.messages}
        placeholder={open ? "Pregunta sobre esta decisión…" : "Escribe a Obe…"}
        before={
          d && (
            <div className="box pad white">
              <small>{d.counterparty}</small>
              <h3 style={{ margin: "5px 0" }}>{d.amountLabel}</h3>
              <Link href={d.recordHref} className="link">
                Ver en {session.app?.name ?? "la app"}
                <ArrowUpRight size={14} />
              </Link>
            </div>
          )
        }
        after={
          d &&
          (d.resolution ? (
            <p className="green">Resuelto / {d.resolution}</p>
          ) : (
            <DecisionOptions id={d.id} options={[d.optionA, d.optionB]} />
          ))
        }
      />
    </>
  );
}
