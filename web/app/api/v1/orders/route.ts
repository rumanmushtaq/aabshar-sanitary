import { body, handler } from "@/lib/api";
import { listOrders } from "@/lib/admin-data";
import { createDeskOrder } from "@/lib/ops/desk";

/** GET ?status=&kind=&q=&page= -> { ok, rows, total, page, pages } (25 per page, newest first). */
export const GET = handler(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const r = await listOrders({
    status: sp.get("status") ?? undefined,
    kind: sp.get("kind") ?? undefined,
    q: sp.get("q")?.slice(0, 100) ?? undefined,
    page: Number(sp.get("page")) || 1,
  });
  return { ok: true, ...r };
});

/** POST a desk order (same fields as the admin order desk) -> { ok, id, no, total, msg }. */
export const POST = handler(async ({ me, req }) => createDeskOrder(me, await body(req)));
