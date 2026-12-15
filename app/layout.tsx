import type { Metadata } from "next";
import { Suspense } from "react";
import { CommandPalette } from "@/components/client/palette";
import { Header } from "@/components/client/header";
import { ShellEvents } from "@/components/client/shell-events";
import { ToastProvider } from "@/components/client/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: "obe. | %s", default: "obe." },
  description: "obe. Espacio de demostración",
};

// Apply the saved theme before first paint (the source of truth is the settings table).
const themeScript = `try{if(localStorage.getItem("obe:dark")==="1")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ToastProvider>
          <Header />
          {children}
          <CommandPalette />
          <Suspense fallback={null}>
            <ShellEvents />
          </Suspense>
        </ToastProvider>
      </body>
    </html>
  );
}
