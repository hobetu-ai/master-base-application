import { Suspense } from "react";
import { MailView } from "@/components/apps/mail-view";
import { TableSkeleton } from "@/components/skeletons";

export default function Page() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <MailView kind="meeting" />
    </Suspense>
  );
}
