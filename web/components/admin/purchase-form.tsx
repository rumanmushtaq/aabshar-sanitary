"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { savePurchase } from "@/lib/actions/admin/purchases";
import { SPEND_LABEL, SPEND_METHODS, purchaseSchema, type PurchaseInput } from "@/lib/actions/admin/schemas";
import type { DeskProduct } from "@/lib/ops/desk";
import { Field, Msg } from "./bits";
import { rs } from "./format";
import { ItemSearch } from "./item-search";

const NUM = { valueAsNumber: true } as const;

/** New purchase: supplier, items with quantity and cost per piece, and what was paid now. */
export function PurchaseForm({ products, suppliers, today, supplierId = 0 }: {
  products: DeskProduct[];
  suppliers: { id: number; name: string; city: string; owed: number }[];
  today: string;
  supplierId?: number;
}) {
  const router = useRouter();
  const by = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const { register, control, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<PurchaseInput>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: { supplierId, supplierName: "", day: today, lines: [], paid: 0, method: "cash", updateCost: true, note: "" },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const [lines, sid, paid] = useWatch({ control, name: ["lines", "supplierId", "paid"] });
  const total = (lines ?? []).reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.cost) || 0), 0);
  const sup = suppliers.find((x) => x.id === Number(sid));

  const add = (p: DeskProduct) => {
    const at = (lines ?? []).findIndex((l) => l.id === p.id);
    if (at >= 0) setValue(`lines.${at}.qty`, (Number(lines[at].qty) || 0) + p.carton);
    else append({ id: p.id, qty: p.carton, cost: p.cost });
  };

  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = handleSubmit(
    async (v) => {
      setMsg(null);
      const r = await savePurchase(v);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      router.push(`/admin/purchases/${r.id}`);
    },
    () => setMsg({ ok: false, text: "Some fields need attention. See the red notes." }),
  );

  return (
    <form className="desk" onSubmit={submit} noValidate>
      <Msg ok={msg?.ok ?? true} text={msg?.text} />
      <div className="desk-cols">
        <div className="stack">
          <fieldset className="fs">
            <legend>Supplier</legend>
            <div className="fg g2">
              <Field label="Supplier" hint={sup ? `We owe ${rs(sup.owed)} now` : "Or leave as one-off and type the seller"} error={errors.supplierId?.message}>
                <select className="in" {...register("supplierId", NUM)}>
                  <option value={0}>One-off seller…</option>
                  {suppliers.map((x) => <option key={x.id} value={x.id}>{x.name}{x.city ? " · " + x.city : ""}</option>)}
                </select>
              </Field>
              {!Number(sid) && (
                <Field label="Seller name" error={errors.supplierName?.message}><input className="in" {...register("supplierName")} /></Field>
              )}
              <Field label="Date" error={errors.day?.message}><input className="in" type="date" {...register("day")} /></Field>
            </div>
          </fieldset>
          <fieldset className="fs">
            <legend>Add items</legend>
            <ItemSearch products={products} onPick={add} price={(p) => p.cost} hint="Prices shown are the current purchase price. Items are added a carton at a time." />
          </fieldset>
        </div>

        <fieldset className="fs bill">
          <legend>Items bought</legend>
          {!fields.length ? (
            <p className="muted small" style={{ margin: "6px 0 12px" }}>No items yet. Search on the left and click an item to add it.</p>
          ) : (
            <ul className="lines">
              {fields.map((f, i) => {
                // fields[i].id is React Hook Form's own key; the SKU is in the form values.
                const l = lines?.[i];
                const p = by.get(l?.id ?? "");
                const le = errors.lines?.[i];
                return (
                  <li key={f.id}>
                    <div className="ln-head">
                      <span><b>{p?.name ?? l?.id}</b> <span className="small muted mono">{l?.id}</span></span>
                      <button type="button" className="b sm ghost" aria-label={`Remove ${p?.name ?? l?.id}`} onClick={() => remove(i)}>✕</button>
                    </div>
                    <div className="ln-row">
                      <label className="ec"><span className="ml">Qty (pcs)</span><input className="in sm" type="number" min={1} inputMode="numeric" {...register(`lines.${i}.qty`, NUM)} /></label>
                      <label className="ec"><span className="ml">Cost / pc</span><input className="in sm" type="number" min={0} inputMode="numeric" {...register(`lines.${i}.cost`, NUM)} /></label>
                      <b className="ln-total">{rs((Number(l?.qty) || 0) * (Number(l?.cost) || 0))}</b>
                    </div>
                    {p && <div className="small muted">{p.stock} in stock · cost now {p.cost ? rs(p.cost) : "not set"} · sells at {rs(p.price)}{p.carton > 1 ? ` · ${p.carton} per carton` : ""}</div>}
                    {(le?.qty?.message || le?.cost?.message) && <div className="ferr">{le?.qty?.message ?? le?.cost?.message}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          {errors.lines?.message && <div className="ferr">{errors.lines.message}</div>}
          <dl className="sum">
            <dt className="tot">Total</dt><dd className="tot">{rs(total)}</dd>
            {Number(paid) < total && <><dt>{Number(sid) ? "Goes to supplier khata" : "Still to pay"}</dt><dd>{rs(total - (Number(paid) || 0))}</dd></>}
          </dl>
          <div className="fg g2">
            <Field
              label={<span className="inline" style={{ justifyContent: "space-between" }}>Paid now (Rs) <button type="button" className="linkbtn" onClick={() => setValue("paid", total)}>full</button></span>}
              error={errors.paid?.message}
            >
              <input className="in" type="number" min={0} inputMode="numeric" {...register("paid", NUM)} />
            </Field>
            <Field label="Paid by" error={errors.method?.message}>
              <select className="in" {...register("method")}>{SPEND_METHODS.map((m) => <option key={m} value={m}>{SPEND_LABEL[m]}</option>)}</select>
            </Field>
          </div>
          <Field label="Note" error={errors.note?.message}><input className="in" placeholder="Optional, e.g. bill number" {...register("note")} /></Field>
          <label className="chk small"><input type="checkbox" {...register("updateCost")} />Update each item&apos;s purchase price (average of stock on hand and this buy)</label>
          <button className="b pri big" type="submit" disabled={isSubmitting || !fields.length}>{isSubmitting ? "Saving…" : `Save purchase · ${rs(total)}`}</button>
        </fieldset>
      </div>
    </form>
  );
}
