"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Closes the mobile menu on navigation and remembers the last page for "Volver a obe". */
export function ShellEvents() {
  const pathname = usePathname();

  useEffect(() => {
    document.body.classList.remove("mobile");
    if (!pathname.startsWith("/ajustes")) sessionStorage.setItem("obe:last", pathname);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("main")) document.body.classList.remove("mobile");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}

/** Applies the theme stored in the database ("Ajustes > Preferencias > Tema"). */
export function ThemeSync({ theme }: { theme: string }) {
  useEffect(() => {
    const dark = theme === "Oscuro" || (theme === "Sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("obe:dark", dark ? "1" : "0");
  }, [theme]);
  return null;
}
