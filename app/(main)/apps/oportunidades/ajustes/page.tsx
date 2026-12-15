import { Suspense } from "react";
import { AppSettings } from "@/components/apps/app-settings";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Ajustes de Oportunidades" };

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <AppSettings slug="oportunidades" />
    </Suspense>
  );
}
