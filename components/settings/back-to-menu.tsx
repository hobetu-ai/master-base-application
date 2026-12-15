"use client";

import { ArrowLeft } from "../icons";

/** Mobile-only "← Ajustes" button: opens the settings menu. */
export function BackToMenu() {
  return (
    <button className="back" onClick={() => document.body.classList.add("mobile")}>
      <ArrowLeft />
      Ajustes
    </button>
  );
}
