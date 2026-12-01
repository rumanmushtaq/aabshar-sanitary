import Link from "next/link";
import { RangeForm } from "./money-forms";
import type { rangeOf } from "./range";

/** Preset links plus custom from / to dates. */
export function RangeBar({ r, base }: { r: ReturnType<typeof rangeOf>; base: string }) {
  return (
    <div className="filters rangebar">
      {r.presets.map(([label, f, t]) => (
        <Link key={label} className={"b sm" + (f === r.from && t === r.to ? " pri" : "")} href={`${base}?from=${f}&to=${t}`}>{label}</Link>
      ))}
      <RangeForm key={r.from + r.to} from={r.from} to={r.to} />
    </div>
  );
}
