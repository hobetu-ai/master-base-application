import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { ArrowLeft, ChevronRight } from "./icons";

/* Small presentational pieces shared by server and client components. */

export const Badge = ({ n }: { n: number }) => (n ? <span className="badge">{n}</span> : null);

export const Pill = ({ children, tone }: { children: ReactNode; tone?: "warn" | "off" }) => (
  <span className={tone ? `tag ${tone}` : "tag"}>{children}</span>
);

export const Bar = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="bar">
    <h2>{title}</h2>
    {children}
  </div>
);

export const Light = ({ icon: Icon }: { icon: ComponentType<{ size?: number }> }) => (
  <span className="light">
    <Icon size={16} />
  </span>
);

export function LineLink({
  href,
  icon,
  title,
  sub,
  end,
}: {
  href: string;
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <Link href={href} className="line">
      {icon}
      <div className="grow">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </div>
      {end}
      <ChevronRight size={15} />
    </Link>
  );
}

export const Box = ({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) => (
  <>
    {title && <h2>{title}</h2>}
    <div className={className ? `box ${className}` : "box"}>{children}</div>
  </>
);

export const Pref = ({ title, desc, children }: { title: ReactNode; desc?: ReactNode; children?: ReactNode }) => (
  <div className="pref">
    <div className="grow">
      <b>{title}</b>
      {desc && <small>{desc}</small>}
    </div>
    {children}
  </div>
);

export const Metrics = ({ items }: { items: [string, ReactNode][] }) => (
  <div className="facts">
    {items.map(([t, v]) => (
      <div className="box" key={t}>
        <small>{t}</small>
        <b>{v}</b>
      </div>
    ))}
  </div>
);

export const Hint = ({ children }: { children: ReactNode }) => <div className="miniinfo">{children}</div>;

export const Fold = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <details>
    <summary>{title}</summary>
    {children}
  </details>
);

/**
 * Bottom-right bar of a process step: back to the previous step and the step's one call to action.
 * `note` (left) says why the action is disabled, when it is.
 */
export const ActionBar = ({
  back,
  note,
  children,
}: {
  back?: string;
  note?: ReactNode;
  children: ReactNode;
}) => (
  <div className="actionbar">
    <small className="grow">{note}</small>
    {back && (
      <Link href={back} className="basic big">
        <ArrowLeft size={16} />
        Atrás
      </Link>
    )}
    {children}
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

/** Static table in the workspace style. Use <DataTable> for search, filters and paging. */
export function Sheet({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  return (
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
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
