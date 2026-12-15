import { Suspense } from "react";
import { ThemeSync } from "@/components/client/shell-events";
import { SettingsNav } from "@/components/settings/settings-nav";
import { SidebarSkeleton } from "@/components/shell/sidebar";
import { getSettings } from "@/lib/data";
import { availableSections } from "@/lib/settings-config";

export const metadata = { title: { default: "Ajustes", template: "obe. | %s" } };

async function Nav() {
  const s = await getSettings();
  const rol = String(s.rol);
  const dispositivo = String(s.dispositivo);
  return (
    <>
      <ThemeSync theme={String(s.tema)} />
      <SettingsNav available={availableSections(rol, dispositivo)} rol={rol} dispositivo={dispositivo} />
    </>
  );
}

export default function SettingsLayout({ children }: LayoutProps<"/ajustes">) {
  return (
    <div className="shell cfg">
      <nav>
        <Suspense fallback={<SidebarSkeleton />}>
          <Nav />
        </Suspense>
      </nav>
      <main>{children}</main>
    </div>
  );
}
