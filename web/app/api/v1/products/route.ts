import { handler } from "@/lib/api";
import { deskProducts } from "@/lib/ops/desk";

/**
 * GET ?q=words&cat=Category -> { ok, products } with price, dealer slabs, cost, stock.
 * Every product is included (hidden and dealer-only too); q matches SKU, name, category and tags.
 */
export const GET = handler(async ({ req }) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const cat = req.nextUrl.searchParams.get("cat") ?? "";
  const words = q ? q.split(/\s+/) : [];
  const products = (await deskProducts()).filter((p) =>
    (!cat || p.cat === cat) && words.every((w) => `${p.id} ${p.name} ${p.cat} ${p.tags} ${p.nameUr ?? ""}`.toLowerCase().includes(w)));
  return { ok: true, products };
});
