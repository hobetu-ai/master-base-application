"use client";

import { useState, type ReactNode } from "react";
import { ZoomIn, ZoomOut } from "../icons";

/** PDF-like document viewer with zoom, as in the mockup. */
export function Viewer({ fileName, children }: { fileName: string; children: ReactNode }) {
  const [zoom, setZoom] = useState(100);
  return (
    <div className="viewer">
      <div className="row between">
        <small>{fileName}</small>
        <div className="row">
          <button className="icon" aria-label="Reducir" onClick={() => setZoom((z) => Math.max(70, z - 15))}>
            <ZoomOut />
          </button>
          <small>{zoom} %</small>
          <button className="icon" aria-label="Ampliar" onClick={() => setZoom((z) => Math.min(175, z + 15))}>
            <ZoomIn />
          </button>
        </div>
      </div>
      <div className="paper" style={{ zoom: `${zoom}%` }}>
        {children}
      </div>
    </div>
  );
}
