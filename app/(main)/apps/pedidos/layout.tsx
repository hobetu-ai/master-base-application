import { AppFrame } from "@/components/apps/frame";

export const metadata = { title: { default: "Pedidos", template: "obe. | %s" } };

export default function Layout({ children }: LayoutProps<"/apps/pedidos">) {
  return <AppFrame slug="pedidos">{children}</AppFrame>;
}
