import { Suspense } from "react";
import { SessionList } from "@/components/obe/session-list";
import { ListSkeleton } from "@/components/skeletons";

export const metadata = { title: { default: "Obe", template: "obe. | %s" } };

/** Obe: the conversation list on the left (folders by department), the conversation on the right. */
export default function Layout({ children }: LayoutProps<"/obe">) {
  return (
    <div className="chat obe">
      <aside className="col sessions" aria-label="Conversaciones">
        <Suspense fallback={<ListSkeleton rows={5} />}>
          <SessionList />
        </Suspense>
      </aside>
      <div className="col">{children}</div>
    </div>
  );
}
