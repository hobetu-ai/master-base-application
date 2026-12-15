import { Suspense } from "react";
import { MailView } from "@/components/apps/mail-view";
import { TableSkeleton } from "@/components/skeletons";

export default function Page(props: PageProps<"/apps/emails/correo/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Item params={props.params} />
    </Suspense>
  );
}

async function Item({ params }: { params: PageProps<"/apps/emails/correo/[id]">["params"] }) {
  const { id } = await params;
  return <MailView kind="email" id={Number(id)} />;
}
