export const TZ = "Europe/Madrid";

const eur2 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const eur0 = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  useGrouping: "always",
});
const usd = new Intl.NumberFormat("es-ES", { style: "currency", currency: "USD" });

/** 1.840,00 € */
export const eur = (n: number | string) => eur2.format(Number(n));
/** 42.000 € */
export const eurRound = (n: number | string) => eur0.format(Number(n));
/** 18,40 US$ */
export const dollars = (n: number | string) => usd.format(Number(n));

const dt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: TZ, ...o });
const fDateTime = dt({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fDate = dt({ day: "numeric", month: "short", year: "numeric" });
const fDay = dt({ day: "numeric", month: "short" });
const fLong = dt({ weekday: "long", day: "numeric", month: "long" });
const fTime = dt({ hour: "2-digit", minute: "2-digit" });
const fKey = dt({ year: "numeric", month: "2-digit", day: "2-digit" });

const toDate = (d: Date | string) => (typeof d === "string" ? new Date(d.length === 10 ? `${d}T12:00:00` : d) : d);

/** 15 dic 2026, 07:59 */
export const dateTime = (d: Date | string) => fDateTime.format(toDate(d));
/** 15 dic 2026 */
export const longDay = (d: Date | string) => fDate.format(toDate(d));
/** 15 dic */
export const shortDay = (d: Date | string) => fDay.format(toDate(d));
/** 07:59 */
export const time = (d: Date | string) => fTime.format(toDate(d));
/** Martes, 15 de diciembre */
export const today = () => {
  const s = fLong.format(new Date());
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** "09:42" today, "Ayer" yesterday, "13 dic" otherwise */
export function relative(d: Date | string) {
  const date = toDate(d);
  const key = fKey.format(date);
  const now = new Date();
  if (key === fKey.format(now)) return time(date);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key === fKey.format(y)) return "Ayer";
  return shortDay(date);
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
