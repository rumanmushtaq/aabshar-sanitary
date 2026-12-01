import { body, handler, idOf } from "@/lib/api";
import { createPurchase, listPurchases } from "@/lib/ops/purchases";

const day = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

/** GET ?from=&to=&supplierId= -> { ok, purchases } */
export const GET = handler(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  return { ok: true, purchases: await listPurchases({ from: day(sp.get("from")), to: day(sp.get("to")), supplierId: idOf(sp.get("supplierId") ?? undefined) ?? undefined }) };
});

/** POST a purchase (same fields as the admin form) -> { ok, id, no, total, msg }. Adds stock. */
export const POST = handler(async ({ me, req }) => createPurchase(me, await body(req)));
