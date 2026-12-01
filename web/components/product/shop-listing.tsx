"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Product } from "@/lib/data";
import type { Mode } from "@/lib/pricing";
import { useCatalog, useI18n, useShop } from "@/components/providers";
import { ProductCard } from "./product-card";
import { BoxIcon } from "./product-icons";
import { allCats, deptOf, slugOf, type Dept } from "@/lib/taxonomy";
import "./shop.css";

const SORTS = ["featured", "low", "high"] as const;
type Sort = (typeof SORTS)[number];
const sortSchema = z.object({ sort: z.enum(SORTS) });
type SortForm = z.infer<typeof sortSchema>;

const SORT_LABEL: Record<Sort, string> = {
  featured: "Featured",
  low: "Price: low to high",
  high: "Price: high to low",
};

/** Price the shopper sees on the card: retail, or the first dealer slab. */
const shown = (p: Product, mode: Mode) => (mode === "dealer" ? p.slabs[0] : p.price);

/** Listing driven by ?d=<department>&cat=<category>. Wrap in <Suspense> (it reads the search params). */
export function ShopListing() {
  const params = useSearchParams();
  const pathname = usePathname();
  const dept = params.get("d") ?? "";
  const cat = params.get("cat") ?? "";

  // The URL is the state; Next keeps useSearchParams in sync with history.pushState.
  const pick = (d: string, c: string) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of [["d", d], ["cat", c]] as const) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    window.history.pushState(null, "", s ? `${pathname}?${s}` : pathname);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return <ShopView dept={dept} cat={cat} onPick={pick} />;
}

/** The listing itself. Without onPick (the prerendered fallback) it shows every product. */
export function ShopView({ dept = "", cat = "", onPick }: { dept?: string; cat?: string; onPick?: (d: string, c: string) => void }) {
  const { t } = useI18n();
  const { mode } = useShop();
  const { catalog, tax, tn } = useCatalog();
  const { register, control } = useForm<SortForm>({ resolver: zodResolver(sortSchema), defaultValues: { sort: "featured" } });
  const sort = useWatch({ control, name: "sort" });

  // Products per category, so empty categories are hidden.
  const count = new Map<string, number>();
  for (const p of catalog) count.set(p.cat, (count.get(p.cat) ?? 0) + 1);
  const deptCount = (d: Dept) => d.cats.reduce((a, c) => a + (count.get(c) ?? 0), 0);

  const depts = tax.depts.filter((d) => deptCount(d) > 0);
  const current = cat ? allCats(tax).find((c) => slugOf(c) === cat) : undefined;
  const D = tax.depts.find((d) => d.slug === dept) ?? (current ? deptOf(tax, current) : undefined);
  const list = catalog.filter((p) => (current ? p.cat === current : D ? D.cats.includes(p.cat) : true));
  if (sort !== "featured") list.sort((a, b) => (shown(a, mode) - shown(b, mode)) * (sort === "low" ? 1 : -1));
  const n = list.length;
  const title = current ?? D?.name ?? "All products";

  return (
    <div className="shop-layout">
      <aside className="shop-side" aria-label={t("Shop by department")}>
        <button type="button" className={"sd-all" + (!D && !current ? " on" : "")} onClick={() => onPick?.("", "")}>
          <span>{t("All departments")}</span><small className="mono">{catalog.length}</small>
        </button>
        <ul className="sd-list">
          {depts.map((d) => {
            const open = D?.slug === d.slug;
            return (
              <li key={d.slug} className={open ? "open" : ""}>
                <button type="button" className={"sd-dept" + (open && !current ? " on" : "")} aria-expanded={open} onClick={() => onPick?.(d.slug, "")}>
                  <span>{tn(d.name)}</span><small className="mono">{deptCount(d)}</small>
                </button>
                {open && (
                  <ul className="sd-cats">
                    {d.cats.filter((c) => count.get(c)).map((c) => (
                      <li key={c}>
                        <button type="button" className={c === current ? "on" : ""} aria-current={c === current || undefined} onClick={() => onPick?.(d.slug, slugOf(c))}>
                          <span>{tn(c)}</span><small className="mono">{count.get(c)}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="shop-main">
        <div className="head">
          <div>
            <span className="eyebrow">{current && D ? tn(D.name) : t("Factory direct from Gujranwala")}</span>
            <h1 className="display h2" style={{ marginTop: 14 }}>{current || D ? tn(title) : t(title)}</h1>
          </div>
        </div>

        {/* Phones: departments and categories as chip rows instead of the sidebar. */}
        <div className="shop-chips">
          <div className="ptabs" role="tablist" aria-label={t("Shop by department")}>
            <button type="button" role="tab" aria-selected={!D} onClick={() => onPick?.("", "")}>{t("All")}</button>
            {depts.map((d) => (
              <button key={d.slug} type="button" role="tab" aria-selected={D?.slug === d.slug} onClick={() => onPick?.(d.slug, "")}>{tn(d.name)}</button>
            ))}
          </div>
          {D && (
            <div className="ptabs" role="tablist" aria-label={t("Categories")}>
              <button type="button" role="tab" aria-selected={!current} onClick={() => onPick?.(D.slug, "")}>{t("All categories")}</button>
              {D.cats.filter((c) => count.get(c)).map((c) => (
                <button key={c} type="button" role="tab" aria-selected={c === current} onClick={() => onPick?.(D.slug, slugOf(c))}>{tn(c)}</button>
              ))}
            </div>
          )}
        </div>

        <div className="shop-bar">
          <p aria-live="polite"><b className="mono">{n}</b> {t(n === 1 ? "product" : "products")}</p>
          <label className="shop-sort">
            <span>{t("Sort by")}</span>
            <select {...register("sort")}>
              {SORTS.map((s) => <option key={s} value={s}>{t(SORT_LABEL[s])}</option>)}
            </select>
          </label>
        </div>

        {n ? (
          <div className="rail shop-grid" role="tabpanel" aria-label={current || D ? tn(title) : t(title)}>
            {list.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        ) : (
          <div className="empty" role="tabpanel">
            <BoxIcon />
            <p>{t("No products in this category yet.")}</p>
            <button className="btn line" type="button" onClick={() => onPick?.("", "")}>{t("View all products")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
