import { Suspense } from "react";
import { Sidebar, SidebarSkeleton } from "@/components/shell/sidebar";

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="shell">
      <nav className="col">
        <Suspense fallback={<SidebarSkeleton />}>
          <Sidebar />
        </Suspense>
      </nav>
      <main>{children}</main>
    </div>
  );
}
