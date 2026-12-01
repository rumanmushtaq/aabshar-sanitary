"use client";

import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { DeskProduct } from "@/lib/ops/desk";
import { rs } from "./format";

const searchSchema = z.object({ q: z.string().max(80) });

/** Search box over every product (name, SKU, category, tags, Urdu name). Click or Enter adds an item. */
export function ItemSearch({ products, onPick, price, hint }: {
  products: DeskProduct[];
  onPick: (p: DeskProduct) => void;
  /** Price shown on each result. */
  price: (p: DeskProduct) => number;
  hint?: string;
}) {
  const { register, control, reset } = useForm<{ q: string }>({ resolver: zodResolver(searchSchema), defaultValues: { q: "" } });
  const q = useWatch({ control, name: "q" }).trim().toLowerCase();
  const hits = useMemo(() => {
    if (!q) return [];
    const words = q.split(/\s+/);
    return products
      .filter((p) => words.every((w) => `${p.id} ${p.name} ${p.cat} ${p.tags} ${p.nameUr ?? ""}`.toLowerCase().includes(w)))
      .slice(0, 30);
  }, [q, products]);

  return (
    <>
      <input
        className="in"
        type="search"
        placeholder="Search name, SKU, category or tag, e.g. “basin mixer” or AB-1204"
        aria-label="Search items"
        autoComplete="off"
        {...register("q")}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (hits[0]) onPick(hits[0]);
          } else if (e.key === "Escape") reset({ q: "" });
        }}
      />
      <ul className="hits" aria-live="polite">
        {q && !hits.length && <li className="muted small">No item matches “{q}”.</li>}
        {hits.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail */}
              {p.img ? <img className="thumb" src={p.img} alt="" loading="lazy" /> : <span className="thumb" />}
              <span className="hit-main">
                <b>{p.name}</b>
                <span className="small muted"><span className="mono">{p.id}</span> · {p.cat}{!p.active && " · hidden"}{p.dealerOnly && " · dealers only"}</span>
              </span>
              <span className="hit-side">
                <b>{rs(price(p))}</b>
                <span className={"small " + (p.stock > 0 ? "muted" : "bad")}>{p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!q && hint && <p className="small muted" style={{ margin: "8px 0 0" }}>{hint}</p>}
    </>
  );
}
