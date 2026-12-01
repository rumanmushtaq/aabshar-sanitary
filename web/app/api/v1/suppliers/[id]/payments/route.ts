import { body, handler, idOf } from "@/lib/api";
import { addSupplierPayment } from "@/lib/ops/purchases";

/** POST { day, amount, method, note } -> records money paid to this supplier. */
export const POST = handler(async ({ me, req, params }) => {
  const b = (await body(req)) as Record<string, unknown> | null;
  return addSupplierPayment(me, { ...b, supplierId: idOf(params.id) ?? 0 });
});
