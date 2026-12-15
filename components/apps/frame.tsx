import { Suspense, type ReactNode } from "react";
import { getApp, getPanelSession } from "@/lib/data";
import { PanelChat, SidePanel } from "../client/side-panel";
import { ChatSkeleton } from "../skeletons";
import { Badge } from "../ui";

async function Pending({ slug }: { slug: string }) {
  const app = await getApp(slug);
  return <Badge n={app?.pending ?? 0} />;
}

/** The department's conversation, for the side panel. A new conversation remounts it (key). */
async function Panel({ slug }: { slug: string }) {
  const [app, session] = await Promise.all([getApp(slug), getPanelSession(slug)]);
  return (
    <PanelChat
      key={session?.id ?? "none"}
      app={slug}
      appName={app?.name ?? slug}
      session={session && { id: session.id, title: session.title, messages: session.messages }}
    />
  );
}

/**
 * Workspace shared by every mini-app. It has no navigation of its own: the sidebar holds
 * Inicio / Histórico / Ajustes, and each screen shows one step with one call to action.
 * The bubble (top right) opens Obe beside the screen, filed under this app's department.
 */
export function AppFrame({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <SidePanel
      badge={
        <Suspense fallback={null}>
          <Pending slug={slug} />
        </Suspense>
      }
      panel={
        <Suspense fallback={<ChatSkeleton />}>
          <Panel slug={slug} />
        </Suspense>
      }
    >
      {children}
    </SidePanel>
  );
}
