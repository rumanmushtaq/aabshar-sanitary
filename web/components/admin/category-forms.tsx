"use client";

import { useState } from "react";
import Link from "next/link";
import { useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { deleteCategory, deleteDepartment, saveCategory, saveDepartment } from "@/lib/actions/admin/categories";
import { categorySchema, deptSchema, type CategoryInput, type DeptInput } from "@/lib/actions/admin/schemas";
import { useSsrForm } from "./use-ssr-form";
import { Cell, Head, RowMsg, useRowSubmit } from "./settings-forms";
import { ActionButton } from "./ui";
import { photoLabel, uploadPhoto } from "./photo";

const NUM = { valueAsNumber: true } as const;
const DEPT_COLS = "56px 1.3fr 1.2fr 1.6fr .5fr 150px";
const CAT_COLS = "1.3fr 1.2fr 1.2fr .5fr .6fr 230px";

export const CatHead = () => <Head cols={CAT_COLS} labels={["Category", "Urdu name", "Department", "Sort", "Products", ""]} />;

/* ---------- department ---------- */

/** Department header row: name, Urdu name, photo (pick or upload) and sort. Without `value` it adds one, sorted `sort`. */
export function DeptRow({ value, images, sort = 0 }: { value?: DeptInput; images: string[]; sort?: number }) {
  const create = !value;
  const blank: DeptInput = { slug: "", name: "", nameUr: "", img: "", sort };
  const { register, handleSubmit, reset, control, setValue, formState: { errors, isSubmitting, isDirty } } = useSsrForm<DeptInput>({
    resolver: zodResolver(deptSchema),
    defaultValues: value ?? blank,
  });
  const { msg, onValid } = useRowSubmit((v: DeptInput) => saveDepartment(v), (v) => reset(create ? blank : v));
  const img = useWatch({ control, name: "img" });

  // A photo uploaded here joins the list and is selected.
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [upErr, setUpErr] = useState("");
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setUpErr("");
    try {
      const r = await uploadPhoto(file);
      if (!r.ok) return setUpErr(r.error);
      setUploaded((u) => [r.url, ...u]);
      setValue("img", r.url, { shouldDirty: true, shouldValidate: true });
    } catch {
      setUpErr("Upload failed. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const list = [...uploaded, ...images.filter((f) => !uploaded.includes(f))];

  return (
    <form className={"erow dept-row" + (create ? " add" : "")} style={{ "--cols": DEPT_COLS } as React.CSSProperties} onSubmit={handleSubmit(onValid)} noValidate>
      {/* eslint-disable-next-line @next/next/no-img-element -- small admin preview */}
      {img ? <img className="thumb lg" src={img} alt="" /> : <span className="thumb lg" />}
      <Cell label="Department"><input className="in sm" placeholder={create ? "New department name" : ""} aria-label="Department name" {...register("name")} /></Cell>
      <Cell label="Urdu name"><input className="in sm" dir="rtl" lang="ur" placeholder="اردو نام" aria-label="Urdu name" {...register("nameUr")} /></Cell>
      <Cell label="Photo">
        <input type="hidden" {...register("img")} />
        <span className="inline">
          <select className="in sm" aria-label="Photo" value={img} onChange={(e) => setValue("img", e.target.value, { shouldDirty: true, shouldValidate: true })}>
            <option value="">Pick a photo</option>
            {list.map((f) => <option key={f} value={f}>{photoLabel(f)}</option>)}
          </select>
          <label className="b sm upl">
            {busy ? "…" : "Upload"}
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </span>
      </Cell>
      <Cell label="Sort"><input className="in sm" type="number" aria-label="Sort" {...register("sort", NUM)} /></Cell>
      <div className="ops">
        <button className={"b sm" + (create ? " pri" : "")} type="submit" disabled={isSubmitting || busy || (!create && !isDirty)}>{create ? "Add department" : "Save"}</button>
        {!create && <ActionButton action={deleteDepartment.bind(null, value.slug)} label="Delete" className="b sm danger" confirm={`Delete the ${value.name} department? It must have no categories left.`} />}
      </div>
      {upErr ? <div className="err small ferr">{upErr}</div> : <RowMsg msg={msg} errors={errors} />}
    </form>
  );
}

/* ---------- category ---------- */

type DeptOpt = { slug: string; name: string };

/** One category: name, Urdu name, department (move), sort. Without `value` it adds one to `dept`, sorted `sort`. */
export function CatRow({ value, products = 0, dept, depts, sort = 0 }: { value?: CategoryInput; products?: number; dept: string; depts: DeptOpt[]; sort?: number }) {
  const create = !value;
  const blank: CategoryInput = { id: 0, dept, name: "", nameUr: "", sort };
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useSsrForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: value ?? blank,
  });
  // After adding, offer the next step: a product in the new category.
  const [added, setAdded] = useState("");
  const { msg, onValid } = useRowSubmit(
    (v: CategoryInput) => saveCategory(v),
    (v) => {
      if (create) setAdded(v.name);
      reset(create ? blank : v);
    },
  );
  const newProduct = (name: string) => `/admin/products/new?cat=${encodeURIComponent(name)}`;

  return (
    <form className={"erow" + (create ? " add" : "")} style={{ "--cols": CAT_COLS } as React.CSSProperties} onSubmit={handleSubmit(onValid)} noValidate>
      <Cell label="Category"><input className="in sm" placeholder={create ? "New category name" : ""} aria-label="Category name" {...register("name")} /></Cell>
      <Cell label="Urdu name"><input className="in sm" dir="rtl" lang="ur" placeholder="اردو نام" aria-label="Urdu name" {...register("nameUr")} /></Cell>
      <Cell label="Department">
        <select className="in sm" aria-label="Department" {...register("dept")}>
          {depts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
      </Cell>
      <Cell label="Sort"><input className="in sm" type="number" aria-label="Sort" {...register("sort", NUM)} /></Cell>
      <span className="small">
        {create ? "" : products ? <Link href={`/admin/products?cat=${encodeURIComponent(value.name)}`}>{products} {products === 1 ? "product" : "products"}</Link> : <span className="muted">None yet</span>}
      </span>
      <div className="ops">
        <button className={"b sm" + (create ? " pri" : "")} type="submit" disabled={isSubmitting || (!create && !isDirty)}>{create ? "Add category" : "Save"}</button>
        {!create && <Link className="b sm" href={newProduct(value.name)}>+ Product</Link>}
        {!create && <ActionButton action={deleteCategory.bind(null, value.id)} label="Delete" className="b sm danger" confirm={`Delete the ${value.name} category?`} />}
      </div>
      {create && added && !Object.keys(errors).length ? (
        <div className="err small" style={{ color: "var(--ok)" }}>
          {added} added. <Link href={newProduct(added)}>Add a product in {added} →</Link>
        </div>
      ) : (
        <RowMsg msg={msg} errors={errors} />
      )}
    </form>
  );
}
