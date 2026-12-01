// Date ranges for the money screens (?from=YYYY-MM-DD&to=YYYY-MM-DD), Pakistan time.
const TZ = "Asia/Karachi";
const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Range from the query, this month by default, plus quick presets. */
export function rangeOf(sp: Record<string, string | string[] | undefined>) {
  const today = iso(new Date());
  const [y, m] = today.split("-").map(Number);
  const first = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, "0")}-01`;
  const lastDay = (yy: number, mm: number) => iso(new Date(Date.UTC(yy, mm, 0, 12)));
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const d30 = iso(new Date(Date.now() - 29 * 86400_000));
  const presets: [string, string, string][] = [
    ["Today", today, today],
    ["Last 30 days", d30, today],
    ["This month", first(y, m), today],
    ["Last month", first(pm[0], pm[1]), lastDay(pm[0], pm[1])],
    ["This year", `${y}-01-01`, today],
  ];
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  let from = one(sp.from), to = one(sp.to);
  if (!ISO.test(from) || !ISO.test(to) || from > to) [from, to] = [first(y, m), today];
  return { from, to, today, presets };
}
