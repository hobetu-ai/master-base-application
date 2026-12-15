"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "../icons";

export type TableRow = {
  key: string | number;
  /** Clicking the row (outside buttons/links) opens this page. */
  href?: string;
  /** Plain text used by the search box. */
  text: string;
  /** Filter group: 1-based index into `filters` (0 = "all"). */
  group?: number;
  cells: ReactNode[];
};

/** Workspace table with search, segmented filter and 8-row pages, as in the mockup. */
export function DataTable({
  columns,
  rows,
  placeholder,
  filters,
  pageSize = 8,
}: {
  columns: string[];
  rows: TableRow[];
  placeholder?: string;
  filters?: string[];
  pageSize?: number;
}) {
  const router = useRouter();
  const [needle, setNeedle] = useState("");
  const [filter, setFilter] = useState(0);
  const [page, setPage] = useState(0);

  const visible = rows.filter(
    (r) => (!filter || r.group === filter) && r.text.toLowerCase().includes(needle.trim().toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const pg = Math.min(page, pages - 1);
  const slice = visible.slice(pg * pageSize, pg * pageSize + pageSize);

  return (
    <>
      {(placeholder || filters) && (
        <div className="filters">
          {placeholder && (
            <label className="lookup">
              <Search size={15} />
              <input
                name="buscar"
                aria-label="Buscar registros"
                placeholder={placeholder}
                value={needle}
                onChange={(e) => {
                  setNeedle(e.target.value);
                  setPage(0);
                }}
              />
            </label>
          )}
          {filters && (
            <div className="seg">
              {filters.map((f, i) => (
                <button
                  key={f}
                  className={i === filter ? "pick" : ""}
                  onClick={() => {
                    setFilter(i);
                    setPage(0);
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="sheetbox">
        <table>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length ? (
              slice.map((r) => (
                <tr
                  key={r.key}
                  data-href={r.href}
                  onClick={(e) => {
                    if (r.href && !(e.target as HTMLElement).closest("a,button,select,input")) router.push(r.href);
                  }}
                >
                  {r.cells.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="empty">
                  Sin resultados para esta búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="row between pager">
        <span>
          {visible.length} {visible.length === 1 ? "registro" : "registros"}
        </span>
        <div className="row">
          {pg > 0 && (
            <button className="icon" aria-label="Página anterior" onClick={() => setPage(pg - 1)}>
              <ChevronLeft />
            </button>
          )}
          {pg + 1} de {pages}
          {pg + 1 < pages && (
            <button className="icon" aria-label="Página siguiente" onClick={() => setPage(pg + 1)}>
              <ChevronRight />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
