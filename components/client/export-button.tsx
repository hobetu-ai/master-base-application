"use client";

import { useRouter } from "next/navigation";
import { Download } from "../icons";
import { useFlash } from "./toast";

/** Last step of the process: download the output, then start over from Inicio. */
export function ExportButton({
  href,
  fileName,
  label,
  done,
  next,
}: {
  href: string;
  fileName: string;
  /** e.g. "Descargar TXT" */
  label: string;
  done: string;
  next: string;
}) {
  const router = useRouter();
  const flash = useFlash();
  return (
    <a
      className="purple big"
      href={href}
      download={fileName}
      onClick={() => {
        // Let the browser start the download, then close the loop back to the first step.
        setTimeout(() => {
          flash(done);
          router.push(next);
        }, 400);
      }}
    >
      <Download size={16} />
      {label}
    </a>
  );
}
