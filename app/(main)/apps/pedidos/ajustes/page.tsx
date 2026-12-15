import { Suspense } from "react";
import { AppSettings } from "@/components/apps/app-settings";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: "Ajustes de Pedidos" };

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <AppSettings slug="pedidos" />
    </Suspense>
  );
}
