import Link from "next/link";
import { getInbox } from "@/lib/data";
import { dateTime } from "@/lib/format";
import { Bar, Box, Empty, Pref } from "../ui";

/** Emails y reuniones: list on the left, the selected item on the right. */
export async function MailView({ kind, id }: { kind: "email" | "meeting"; id?: number }) {
  const items = await getInbox(kind);
  const meet = kind === "meeting";
  const base = meet ? "/apps/emails/reuniones" : "/apps/emails/correo";
  const current = items.find((i) => i.id === id) ?? items[0];

  return (
    <>
      <Bar title={meet ? "Mis reuniones" : "Correo recibido"} />
      {current ? (
        <div className="mailgrid box">
          <div>
            {items.map((i) => (
              <Link key={i.id} href={`${base}/${i.id}`} className={i.id === current.id ? "line chosen" : "line"}>
                <div>
                  <b>{i.title}</b>
                  <small>{i.subtitle}</small>
                </div>
              </Link>
            ))}
          </div>
          <article className="stack">
            <h2>{current.title}</h2>
            <small>
              {current.subtitle} / {dateTime(current.receivedAt)}
            </small>
            <p>{current.body}</p>
            {meet && current.nextStep && (
              <Box title="Acuerdos">
                <Pref title="Próximo paso" desc={current.nextStep} />
              </Box>
            )}
            {current.linkHref && (
              <div>
                <Link href={current.linkHref} className="link">
                  {current.linkLabel}
                </Link>
              </div>
            )}
            <div>
              <Link href="/obe" className="basic">
                Abrir chat con Obe
              </Link>
            </div>
          </article>
        </div>
      ) : (
        <Empty>No hay {meet ? "reuniones" : "correos"}.</Empty>
      )}
    </>
  );
}
