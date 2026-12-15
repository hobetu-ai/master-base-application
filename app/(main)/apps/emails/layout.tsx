import { AppFrame } from "@/components/apps/frame";

export const metadata = { title: { default: "Emails y reuniones", template: "obe. | %s" } };

export default function Layout({ children }: LayoutProps<"/apps/emails">) {
  return (
    <AppFrame slug="emails">
      {children}
    </AppFrame>
  );
}
