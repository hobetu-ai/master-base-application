import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SessionChat } from "@/components/obe/session-chat";
import { ChatSkeleton } from "@/components/skeletons";

export const metadata = { title: "Conversación" };

export default function Page(props: PageProps<"/obe/[session]">) {
  return (
    <Suspense fallback={<ChatSkeleton />}>
      <Session params={props.params} />
    </Suspense>
  );
}

async function Session({ params }: { params: PageProps<"/obe/[session]">["params"] }) {
  const id = Number((await params).session);
  if (!Number.isInteger(id)) notFound();
  return <SessionChat id={id} />;
}
