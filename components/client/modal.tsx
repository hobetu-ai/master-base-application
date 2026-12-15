"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "../icons";

const CloseCtx = createContext<() => void>(() => {});
/** Inside a modal: closes it. */
export const useCloseModal = () => useContext(CloseCtx);

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onMouseDown={(e) => {
        // Close when clicking the backdrop (outside the dialog box).
        const r = ref.current!.getBoundingClientRect();
        const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) onClose();
      }}
    >
      {open && (
        <CloseCtx.Provider value={onClose}>
          <div className="bar">
            <h2>{title}</h2>
            <button className="icon" aria-label="Cerrar" title="Cerrar" onClick={onClose}>
              <X />
            </button>
          </div>
          <div className="stack">{children}</div>
        </CloseCtx.Provider>
      )}
    </dialog>
  );
}

/** A button that opens a modal. Content can be server-rendered children. */
export function ModalTrigger({
  title,
  label,
  className,
  ariaLabel,
  children,
}: {
  title: ReactNode;
  label: ReactNode;
  className?: string;
  ariaLabel?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  return (
    <>
      <button className={className} aria-label={ariaLabel} title={ariaLabel} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title}>
        {children}
      </Modal>
    </>
  );
}

/** A primary button that just closes the modal it is in. */
export function CloseButton({ children = "Entendido", className = "purple" }: { children?: ReactNode; className?: string }) {
  const close = useCloseModal();
  return (
    <button className={className} onClick={close}>
      {children}
    </button>
  );
}
