"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FIN, type FinishId } from "@/lib/data";
import { placeDeskOrder } from "@/lib/actions/admin/desk";
import { DESK_PAY, DESK_PAY_LABEL, deskOrderSchema, type DeskOrderInput } from "@/lib/actions/admin/schemas";
import type { DeskDealer, DeskProduct } from "@/lib/ops/desk";
import { Field, Msg } from "./bits";
import { rs } from "./format";
import { ItemSearch } from "./item-search";

type Line = DeskOrderInput["lines"][number] & { /** Price typed by hand: no longer follows qty and customer. */ custom: boolean };
type DeskForm = Omit<DeskOrderInput, "lines"> & { lines: Line[] };

const NUM = { valueAsNumber: true } as const;
const BLANK: DeskForm = {
  customer: "walkin", dealerId: 0, name: "", phone: "", city: "", addr: "", lines: [],
  discount: 0, fee: 0, pay: "cash", paid: 0, status: "delivered", allowShort: false, note: "",
};

/** Price of one piece: dealer slab for the quantity (1–4, 5–19, 20+ cartons) or home price, times the finish. */
function autoPrice(p: DeskProduct, fin: string, qty: number, dealer: boolean) {
  const m = fin ? (FIN[fin as FinishId]?.mult ?? 1) : 1;
  const ctn = qty / p.carton;
  return Math.round((dealer ? p.slabs[ctn >= 20 ? 2 : ctn >= 5 ? 1 : 0] : p.price) * m);
}

/** Order desk: search items, build the bill for a dealer shop or walk-in customer, take payment. */
export function OrderDesk({ products, dealers }: { products: DeskProduct[]; dealers: DeskDealer[] }) {
  const by = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const { register, control, handleSubmit, setValue, reset, formState: { errors, isSubmitting } } = useForm<DeskForm>({
    resolver: zodResolver(deskOrderSchema) as unknown as Resolver<DeskForm>,
    defaultValues: BLANK,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const [customer, dealerId, lines, discount, fee, paid, pay] = useWatch({ control, name: ["customer", "dealerId", "lines", "discount", "fee", "paid", "pay"] });
  const isDealer = customer === "dealer";
  const dealer = dealers.find((d) => d.id === Number(dealerId));

  // Prices follow quantity, finish and customer type until typed by hand.
  useEffect(() => {
    lines?.forEach((l, i) => {
      const p = by.get(l.id);
      if (!p || l.custom) return;
      const want = autoPrice(p, l.fin, Number(l.qty) || 1, isDealer);
      if (want !== l.price) setValue(`lines.${i}.price`, want);
    });
  }, [lines, isDealer, by, setValue]);

  const add = (p: DeskProduct) => {
    const at = lines.findIndex((l) => l.id === p.id && l.fin === (p.fins[0] ?? ""));
    const step = isDealer ? p.carton : 1;
    if (at >= 0) setValue(`lines.${at}.qty`, (Number(lines[at].qty) || 0) + step, { shouldDirty: true });
    else append({ id: p.id, fin: p.fins[0] ?? "", qty: step, price: autoPrice(p, p.fins[0] ?? "", step, isDealer), custom: false });
  };

  const sub = (lines ?? []).reduce((a, l) => a + (Number(l.price) || 0) * (Number(l.qty) || 0), 0);
  const cost = (lines ?? []).reduce((a, l) => a + (by.get(l.id)?.cost ?? 0) * (Number(l.qty) || 0), 0);
  const total = Math.max(0, sub - (Number(discount) || 0)) + (Number(fee) || 0);
  const profit = sub - (Number(discount) || 0) - cost;
  const due = total - (Number(paid) || 0);
  const pcsShort = (lines ?? []).filter((l) => (by.get(l.id)?.stock ?? 0) < (Number(l.qty) || 0));

  const [done, setDone] = useState<{ id: number; no: string; msg: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = handleSubmit(
    async (v) => {
      setMsg(null);
      const r = await placeDeskOrder(v);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setDone({ id: r.id, no: r.no, msg: r.msg ?? "" });
      reset({ ...BLANK, customer: v.customer, dealerId: 0 });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    () => setMsg({ ok: false, text: "Some fields need attention. See the red notes." }),
  );

  const lineErr = (i: number) => {
    const le = errors.lines?.[i];
    return le?.qty?.message ?? le?.price?.message ?? le?.fin?.message ?? le?.id?.message;
  };

  return (
    <form className="desk" onSubmit={submit} noValidate>
      {done && (
        <div className="msg ok" role="status">
          {done.msg}{" "}
          <Link href={`/admin/orders/${done.id}`}>Open {done.no}</Link> · <a href={`/admin/orders/${done.id}/slip`} target="_blank" rel="noopener">Print slip</a>
        </div>
      )}
      <Msg ok={msg?.ok ?? true} text={msg?.text} />

      <div className="desk-cols">
        {/* ---------- left: customer and item search ---------- */}
        <div className="stack">
          <fieldset className="fs">
            <legend>Customer</legend>
            <div className="f">
              <div className="seg" role="radiogroup" aria-label="Customer type">
                <label className={!isDealer ? "on" : ""}><input type="radio" value="walkin" {...register("customer")} />Walk-in / home</label>
                <label className={isDealer ? "on" : ""}><input type="radio" value="dealer" {...register("customer")} />Dealer shop</label>
              </div>
              {isDealer ? (
                <>
                  <Field label="Dealer shop" error={errors.dealerId?.message}>
                    <select className="in" {...register("dealerId", NUM)}>
                      <option value={0}>Pick a shop…</option>
                      {dealers.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.city}</option>)}
                    </select>
                  </Field>
                  {dealer && (
                    <p className="small muted" style={{ margin: 0 }}>
                      Tier {dealer.tier} · khata {rs(dealer.balance)} · credit left <b style={{ color: dealer.available ? "var(--ok)" : "var(--bad)" }}>{rs(dealer.available)}</b> of {rs(dealer.creditLimit)}
                    </p>
                  )}
                </>
              ) : (
                <div className="fg g2">
                  <Field label="Name" hint="Empty = Walk-in customer" error={errors.name?.message}><input className="in" {...register("name")} /></Field>
                  <Field label="Phone" error={errors.phone?.message}><input className="in mono" inputMode="tel" {...register("phone")} /></Field>
                  <Field label="City" hint="Empty = Gujranwala" error={errors.city?.message}><input className="in" {...register("city")} /></Field>
                  <Field label="Address" hint="For delivery" error={errors.addr?.message}><input className="in" {...register("addr")} /></Field>
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="fs">
            <legend>Add items</legend>
            <ItemSearch
              products={products}
              onPick={add}
              price={(p) => (isDealer ? p.slabs[0] : p.price)}
              hint={`Type to search. Enter adds the first result.${isDealer ? " Dealer items are added a carton at a time." : ""}`}
            />
          </fieldset>
        </div>

        {/* ---------- right: the bill ---------- */}
        <fieldset className="fs bill">
          <legend>Bill</legend>
          {!fields.length ? (
            <p className="muted small" style={{ margin: "6px 0 12px" }}>No items yet. Search on the left and click an item to add it.</p>
          ) : (
            <ul className="lines">
              {fields.map((f, i) => {
                // fields[i].id is React Hook Form's own key; the SKU is in the form values.
                const l = lines[i];
                const p = by.get(l?.id ?? "");
                if (!p) return null;
                const qty = Number(l?.qty) || 0;
                const price = Number(l?.price) || 0;
                const err = lineErr(i);
                return (
                  <li key={f.id}>
                    <div className="ln-head">
                      <span><b>{p.name}</b> <span className="small muted mono">{p.id}</span></span>
                      <button type="button" className="b sm ghost" aria-label={`Remove ${p.name}`} onClick={() => remove(i)}>✕</button>
                    </div>
                    <div className="ln-row">
                      {p.fins.length > 0 && (
                        <select className="in sm" aria-label="Finish" {...register(`lines.${i}.fin`)}>
                          {p.fins.map((fn) => <option key={fn} value={fn}>{FIN[fn as FinishId]?.label ?? fn}</option>)}
                        </select>
                      )}
                      <label className="ec"><span className="ml">Qty (pcs)</span>
                        <input className="in sm" type="number" min={1} inputMode="numeric" aria-label="Quantity in pieces" {...register(`lines.${i}.qty`, NUM)} />
                      </label>
                      <label className="ec"><span className="ml">Price / pc</span>
                        <input className="in sm" type="number" min={0} inputMode="numeric" aria-label="Price per piece"
                          {...register(`lines.${i}.price`, { ...NUM, onChange: () => setValue(`lines.${i}.custom`, true) })} />
                      </label>
                      <b className="ln-total">{rs(qty * price)}</b>
                    </div>
                    <div className="small muted">
                      {isDealer && p.carton > 1 && <>{(qty / p.carton).toLocaleString("en-PK", { maximumFractionDigits: 1 })} ctn of {p.carton} · </>}
                      {p.cost ? <>cost {rs(p.cost)} · margin {price ? Math.round(((price - p.cost) / price) * 100) : 0}%</> : <span>no purchase price set</span>}
                      {l?.custom && <> · <button type="button" className="linkbtn" onClick={() => setValue(`lines.${i}.custom`, false)}>use list price</button></>}
                      {p.stock < qty && <span className="bad"> · only {p.stock} in stock</span>}
                    </div>
                    {err && <div className="ferr">{err}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          {errors.lines?.message && <div className="ferr">{errors.lines.message}</div>}
          {errors.lines?.root?.message && <div className="ferr">{errors.lines.root.message}</div>}

          <div className="fg g2">
            <Field label="Discount (Rs)" error={errors.discount?.message}><input className="in" type="number" min={0} inputMode="numeric" {...register("discount", NUM)} /></Field>
            <Field label="Delivery fee (Rs)" error={errors.fee?.message}><input className="in" type="number" min={0} inputMode="numeric" {...register("fee", NUM)} /></Field>
          </div>

          <dl className="sum">
            <dt>Items</dt><dd>{rs(sub)}</dd>
            {Number(discount) > 0 && <><dt>Discount</dt><dd>−{rs(Number(discount))}</dd></>}
            {Number(fee) > 0 && <><dt>Delivery</dt><dd>{rs(Number(fee))}</dd></>}
            <dt className="tot">Total</dt><dd className="tot">{rs(total)}</dd>
            <dt>Profit</dt><dd style={{ color: profit >= 0 ? "var(--ok)" : "var(--bad)" }}>{rs(profit)}{cost === 0 && sub > 0 ? " (no costs set)" : ""}</dd>
          </dl>

          <div className="fg g2">
            <Field label="Payment" error={errors.pay?.message}>
              <select className="in" {...register("pay")}>
                {DESK_PAY.filter((p) => isDealer || p !== "credit").map((p) => <option key={p} value={p}>{DESK_PAY_LABEL[p]}</option>)}
              </select>
            </Field>
            <Field
              label={<span className="inline" style={{ justifyContent: "space-between" }}>Paid now (Rs) <button type="button" className="linkbtn" onClick={() => setValue("paid", total)}>full</button></span>}
              hint={due > 0 ? (isDealer ? `${rs(due)} goes to the khata` : `${rs(due)} still to collect`) : undefined}
              error={errors.paid?.message}
            >
              <input className="in" type="number" min={0} inputMode="numeric" {...register("paid", NUM)} />
            </Field>
          </div>
          {pay === "credit" && Number(paid) > 0 && <p className="small muted" style={{ margin: 0 }}>Part paid now, the rest on credit.</p>}

          <Field label="Status">
            <select className="in" {...register("status")}>
              <option value="delivered">Handed over now (counter sale)</option>
              <option value="confirmed">To deliver later</option>
            </select>
          </Field>
          <Field label="Note" error={errors.note?.message}><input className="in" placeholder="Optional, e.g. builty number" {...register("note")} /></Field>
          {pcsShort.length > 0 && (
            <label className="chk small"><input type="checkbox" {...register("allowShort")} />Sell even if stock is short (stock stops at 0)</label>
          )}
          <button className="b pri big" type="submit" disabled={isSubmitting || !fields.length}>
            {isSubmitting ? "Placing…" : `Place order · ${rs(total)}`}
          </button>
        </fieldset>
      </div>
    </form>
  );
}
