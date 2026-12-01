"use client";

import { useRouter, usePathname } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { saveExpense } from "@/lib/actions/admin/expenses";
import { paySupplier, saveSupplierAction } from "@/lib/actions/admin/purchases";
import {
  EXPENSE_CATS, SPEND_LABEL, SPEND_METHODS, expenseSchema, rangeSchema, supplierPaymentSchema, supplierSchema,
  type ExpenseInput, type SupplierInput, type SupplierPaymentInput,
} from "@/lib/actions/admin/schemas";
import { useSsrForm } from "./use-ssr-form";
import { Cell, Head, RowMsg, useRowSubmit } from "./settings-forms";

const NUM = { valueAsNumber: true } as const;

/* ---------- suppliers ---------- */

const SUP_COLS = "1.3fr 1fr 1fr 1.4fr .7fr 110px";
export const SupplierHead = () => <Head cols={SUP_COLS} labels={["Supplier", "Phone", "City", "Note", "Active", ""]} />;

export function SupplierRow({ value }: { value?: SupplierInput }) {
  const create = !value;
  const blank: SupplierInput = { id: 0, name: "", phone: "", city: "", note: "", active: true };
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useSsrForm<SupplierInput>({ resolver: zodResolver(supplierSchema), defaultValues: value ?? blank });
  const { msg, onValid } = useRowSubmit((v: SupplierInput) => saveSupplierAction(v), (v) => reset(create ? blank : v));
  return (
    <form className={"erow" + (create ? " add" : "")} style={{ "--cols": SUP_COLS } as React.CSSProperties} onSubmit={handleSubmit(onValid)} noValidate>
      <Cell label="Supplier"><input className="in sm" placeholder={create ? "New supplier name" : ""} aria-label="Supplier name" {...register("name")} /></Cell>
      <Cell label="Phone"><input className="in sm mono" aria-label="Phone" {...register("phone")} /></Cell>
      <Cell label="City"><input className="in sm" aria-label="City" {...register("city")} /></Cell>
      <Cell label="Note"><input className="in sm" aria-label="Note" {...register("note")} /></Cell>
      <label className="chk small"><input type="checkbox" {...register("active")} />Active</label>
      <div className="ops"><button className={"b sm" + (create ? " pri" : "")} type="submit" disabled={isSubmitting || (!create && !isDirty)}>{create ? "Add" : "Save"}</button></div>
      <RowMsg msg={msg} errors={errors} />
    </form>
  );
}

const PAY_COLS = "1fr 1fr 1fr 1.6fr 120px";

/** Payment to a supplier: lowers what we owe. */
export function SupplierPaymentRow({ supplierId, today }: { supplierId: number; today: string }) {
  const blank: SupplierPaymentInput = { supplierId, day: today, amount: 0, method: "cash", note: "" };
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SupplierPaymentInput>({ resolver: zodResolver(supplierPaymentSchema), defaultValues: blank });
  const { msg, onValid } = useRowSubmit((v: SupplierPaymentInput) => paySupplier(v), () => reset(blank));
  return (
    <>
      <Head cols={PAY_COLS} labels={["Date", "Amount (Rs)", "Paid by", "Note", ""]} />
      <form className="erow add" style={{ "--cols": PAY_COLS } as React.CSSProperties} onSubmit={handleSubmit(onValid)} noValidate>
        <Cell label="Date"><input className="in sm" type="date" aria-label="Date" {...register("day")} /></Cell>
        <Cell label="Amount (Rs)"><input className="in sm" type="number" min={1} inputMode="numeric" aria-label="Amount" {...register("amount", NUM)} /></Cell>
        <Cell label="Paid by"><select className="in sm" aria-label="Paid by" {...register("method")}>{SPEND_METHODS.map((m) => <option key={m} value={m}>{SPEND_LABEL[m]}</option>)}</select></Cell>
        <Cell label="Note"><input className="in sm" placeholder="Cheque no., who took it…" aria-label="Note" {...register("note")} /></Cell>
        <div className="ops"><button className="b sm pri" type="submit" disabled={isSubmitting}>Record payment</button></div>
        <RowMsg msg={msg} errors={errors} />
      </form>
    </>
  );
}

/* ---------- expenses ---------- */

const EXP_COLS = "1fr 1.3fr 1fr 1fr 1.6fr 110px";
export const ExpenseHead = () => <Head cols={EXP_COLS} labels={["Date", "Category", "Amount (Rs)", "Paid by", "Note", ""]} />;

export function ExpenseRow({ today }: { today: string }) {
  const blank: ExpenseInput = { day: today, category: "Other", amount: 0, method: "cash", note: "" };
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ExpenseInput>({ resolver: zodResolver(expenseSchema), defaultValues: { ...blank, category: "" as ExpenseInput["category"] } });
  const { msg, onValid } = useRowSubmit((v: ExpenseInput) => saveExpense(v), (v) => reset({ ...blank, day: v.day, category: "" as ExpenseInput["category"] }));
  return (
    <form className="erow add" style={{ "--cols": EXP_COLS } as React.CSSProperties} onSubmit={handleSubmit(onValid)} noValidate>
      <Cell label="Date"><input className="in sm" type="date" aria-label="Date" {...register("day")} /></Cell>
      <Cell label="Category">
        <select className="in sm" aria-label="Category" {...register("category")}>
          <option value="">Pick…</option>
          {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Cell>
      <Cell label="Amount (Rs)"><input className="in sm" type="number" min={1} inputMode="numeric" aria-label="Amount" {...register("amount", NUM)} /></Cell>
      <Cell label="Paid by"><select className="in sm" aria-label="Paid by" {...register("method")}>{SPEND_METHODS.map((m) => <option key={m} value={m}>{SPEND_LABEL[m]}</option>)}</select></Cell>
      <Cell label="Note"><input className="in sm" placeholder="e.g. November rent" aria-label="Note" {...register("note")} /></Cell>
      <div className="ops"><button className="b sm pri" type="submit" disabled={isSubmitting}>Add</button></div>
      <RowMsg msg={msg} errors={errors} />
    </form>
  );
}

/* ---------- date range ---------- */

/** From / to dates; applying them updates ?from=&to= on the current page. */
export function RangeForm({ from, to }: { from: string; to: string }) {
  const router = useRouter();
  const path = usePathname();
  const { register, handleSubmit, formState: { errors } } = useForm<{ from: string; to: string }>({ resolver: zodResolver(rangeSchema), defaultValues: { from, to } });
  return (
    <form className="inline range" onSubmit={handleSubmit((v) => router.push(`${path}?from=${v.from}&to=${v.to}`))} noValidate>
      <input className="in sm" type="date" aria-label="From" {...register("from")} />
      <span className="muted">to</span>
      <input className="in sm" type="date" aria-label="To" {...register("to")} />
      <button className="b sm" type="submit">Show</button>
      {(errors.to?.message || errors.from?.message) && <span className="ferr">{errors.to?.message ?? errors.from?.message}</span>}
    </form>
  );
}
