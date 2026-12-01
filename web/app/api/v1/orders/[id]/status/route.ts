import { body, handler, idOf } from "@/lib/api";
import { changeOrderStatus } from "@/lib/ops/orders";

/** POST { status, note? } -> moves the order on (cancelling puts stock back and clears its khata debt). */
export const POST = handler(async ({ me, req, params }) => {
  const b = (await body(req)) as { status?: unknown; note?: unknown } | null;
  return changeOrderStatus(me, { id: idOf(params.id) ?? 0, status: b?.status, note: typeof b?.note === "string" ? b.note : "" });
});
