import { handler, idOf } from "@/lib/api";
import { getOrder } from "@/lib/admin-data";

/** GET -> { ok, order, items, events, dealer } */
export const GET = handler(async ({ params }) => {
  const id = idOf(params.id);
  const o = id ? await getOrder(id) : null;
  return o ? { ok: true, ...o } : { ok: false, error: "Order not found." };
});
