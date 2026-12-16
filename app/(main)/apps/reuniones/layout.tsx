import { AppFrame } from "@/components/apps/frame";

export const metadata = { title: { default: "Reuniones", template: "obe. | %s" } };

export default function Layout({ children }: LayoutProps<"/apps/reuniones">) {
  return <AppFrame slug="reuniones">{children}</AppFrame>;
}
