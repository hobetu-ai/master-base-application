import { Suspense } from "react";
import { SettingsPage } from "@/components/settings/sections";
import { PrefsSkeleton } from "@/components/skeletons";
import { sectionByKey } from "@/lib/settings-config";

export async function generateMetadata({ params }: PageProps<"/ajustes/[section]">) {
  const { section } = await params;
  return { title: `Ajustes / ${sectionByKey(section)?.label ?? "Ajustes"}` };
}

export default function Page(props: PageProps<"/ajustes/[section]">) {
  return (
    <Suspense
      fallback={
        <section className="prefs">
          <PrefsSkeleton />
        </section>
      }
    >
      <Section params={props.params} />
    </Suspense>
  );
}

async function Section({ params }: { params: PageProps<"/ajustes/[section]">["params"] }) {
  const { section } = await params;
  return <SettingsPage section={section} />;
}
