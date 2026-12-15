import { AppFrame } from "@/components/apps/frame";

export const metadata = { title: { default: "Oportunidades", template: "obe. | %s" } };

export default function Layout({ children }: LayoutProps<"/apps/oportunidades">) {
  return (
    <AppFrame slug="oportunidades">
      {children}
    </AppFrame>
  );
}
