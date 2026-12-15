import { Suspense } from "react";
import { SettingsPage } from "@/components/settings/sections";
import { PrefsSkeleton } from "@/components/skeletons";

export const metadata = { title: "Ajustes / Agentes" };

export default function Page(props: PageProps<"/ajustes/agentes/[agent]">) {
  return (
    <Suspense
      fallback={
        <section className="prefs">
          <PrefsSkeleton />
        </section>
      }
    >
      <Agent params={props.params} />
    </Suspense>
  );
}

async function Agent({ params }: { params: PageProps<"/ajustes/agentes/[agent]">["params"] }) {
  const { agent } = await params;
  return <SettingsPage section="agentes" agentSlug={agent} />;
}
