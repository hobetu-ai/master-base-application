"use client";

import { useTransition, type ReactNode } from "react";
import { useCloseModal } from "./modal";
import { useFlash } from "./toast";

/**
 * Runs a bound server action on click. Pass e.g. `action={resetDemo}` or `action={confirmRoutine.bind(null, id, sessionId)}`.
 */
export function ActionButton({
  action,
  children,
  className = "basic",
  flash,
  ariaLabel,
  disabled,
  closeModal,
}: {
  action: () => Promise<unknown>;
  children: ReactNode;
  className?: string;
  flash?: string;
  ariaLabel?: string;
  disabled?: boolean;
  closeModal?: boolean;
}) {
  const [pending, start] = useTransition();
  const show = useFlash();
  const close = useCloseModal();
  return (
    <button
      className={className}
      aria-label={ariaLabel}
      title={ariaLabel}
      disabled={pending || disabled}
      aria-busy={pending}
      onClick={() =>
        start(async () => {
          await action();
          if (closeModal) close();
          if (flash) show(flash);
        })
      }
    >
      {children}
    </button>
  );
}
