import type { ReactNode } from "react";
import { Check } from "../icons";

/**
 * Head of a mini-app screen: the app name, then either the step tracker (a process step: no title,
 * the tracker says what to do) or a one-word title (Histórico, Ajustes). No explanatory text.
 */
export function PageHead({
  app,
  title,
  steps,
  step,
}: {
  app: string;
  title?: ReactNode;
  steps?: readonly string[];
  /** 1-based position in `steps`. */
  step?: number;
}) {
  return (
    <div className="pagehead">
      <small>{app}</small>
      {title && <h1>{title}</h1>}
      {steps && step && (
        <ol className="steps" aria-label={`Paso ${step} de ${steps.length}`}>
          {steps.map((s, i) => {
            const n = i + 1;
            return (
              <li key={s} className={n < step ? "done" : n === step ? "now" : undefined} aria-current={n === step ? "step" : undefined}>
                <span>{n < step ? <Check size={13} /> : n}</span>
                {s}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
