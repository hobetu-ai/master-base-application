import { Suspense } from "react";
import { MailView } from "@/components/apps/mail-view";
import { TableSkeleton } from "@/components/skeletons";

export default function Page(props: PageProps<"/apps/emails/reuniones/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Item params={props.params} />
    </Suspense>
  );
}

async function Item({ params }: { params: PageProps<"/apps/emails/reuniones/[id]">["params"] }) {
  const { id } = await params;
  return <MailView kind="meeting" id={Number(id)} />;
}
