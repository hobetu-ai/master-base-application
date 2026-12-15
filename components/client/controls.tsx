"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useFlash } from "./toast";

/*
 * Settings controls in the mockup's ".pref" row style. Each one persists through a bound
 * server action, e.g. `action={setSetting.bind(null, "idioma")}`.
 */

function Row({ title, desc, children }: { title: ReactNode; desc?: ReactNode; children: ReactNode }) {
  return (
    <div className="pref">
      <div className="grow">
        <b>{title}</b>
        {desc && <small>{desc}</small>}
      </div>
      {children}
    </div>
  );
}

function useSave<T>(action: (v: T) => Promise<unknown>, message = "Guardado") {
  const [, start] = useTransition();
  const flash = useFlash();
  return (v: T) =>
    start(async () => {
      await action(v);
      flash(message);
    });
}

export function SelectControl({
  title,
  desc,
  options,
  value,
  action,
}: {
  title: ReactNode;
  desc?: ReactNode;
  options: string[];
  value: string;
  action: (v: string) => Promise<unknown>;
}) {
  const [v, setV] = useState(value);
  const save = useSave(action);
  const name = useId();
  return (
    <Row title={title} desc={desc}>
      <select
        name={name}
        aria-label={typeof title === "string" ? title : undefined}
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          save(e.target.value);
        }}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </Row>
  );
}

export function SwitchControl({
  title,
  desc,
  value,
  action,
}: {
  title: ReactNode;
  desc?: ReactNode;
  value: boolean;
  action: (v: boolean) => Promise<unknown>;
}) {
  const [on, setOn] = useState(value);
  const save = useSave(action);
  return (
    <Row title={title} desc={desc}>
      <button
        role="switch"
        aria-checked={on}
        aria-label={typeof title === "string" ? title : undefined}
        className={on ? "sw y" : "sw"}
        onClick={() => {
          setOn(!on);
          save(!on);
        }}
      >
        <i />
      </button>
    </Row>
  );
}

export function FieldControl({
  title,
  desc,
  value,
  type = "number",
  action,
}: {
  title: ReactNode;
  desc?: ReactNode;
  value: string;
  type?: "number" | "time" | "text";
  action: (v: string) => Promise<unknown>;
}) {
  const save = useSave(action);
  const name = useId();
  return (
    <Row title={title} desc={desc}>
      <input
        name={name}
        type={type}
        min={type === "number" ? 0 : undefined}
        aria-label={typeof title === "string" ? title : undefined}
        defaultValue={value}
        onChange={(e) => {
          if (e.target.validity.valid && e.target.value) save(e.target.value);
        }}
      />
    </Row>
  );
}

export function TextAreaControl({
  value,
  label,
  note,
  action,
}: {
  value: string;
  label: string;
  note?: string;
  action: (v: string) => Promise<unknown>;
}) {
  const save = useSave(action, "Instrucciones guardadas");
  const name = useId();
  return (
    <div className="pad">
      <textarea
        name={name}
        aria-label={label}
        defaultValue={value}
        onBlur={(e) => {
          if (e.target.value.trim() && e.target.value !== value) save(e.target.value);
        }}
      />
      {note && <small>{note}</small>}
    </div>
  );
}
