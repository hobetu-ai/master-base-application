import Link from "next/link";
import type { DecisionWithSession } from "@/lib/data";
import { AgentAvatar } from "../avatar";
import { DecisionOptions } from "../client/decision-options";
import { ArrowUpRight } from "../icons";

/** Obe's open question, embedded in the record it is about. `thread` links to the conversation where Obe asked. */
export function DecisionPrompt({ decision: d, thread = true }: { decision: DecisionWithSession; thread?: boolean }) {
  return (
    <section className="prompt">
      <div className="row">
        <AgentAvatar avatar={0} size={28} />
        <b className="grow">Obe</b>
        {thread && d.sessionId && (
          <Link href={`/obe/${d.sessionId}`} className="link">
            Ver hilo <ArrowUpRight size={14} />
          </Link>
        )}
      </div>
      {d.resolution ? (
        <p className="green">Resuelto / {d.resolution}</p>
      ) : (
        <>
          <p>{d.context}</p>
          <DecisionOptions id={d.id} options={[d.optionA, d.optionB]} />
        </>
      )}
    </section>
  );
}
