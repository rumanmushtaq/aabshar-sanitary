import { handler, idOf } from "@/lib/api";
import { getSupplier } from "@/lib/ops/purchases";

/** GET -> { ok, supplier } with khata (running balance) and purchases. */
export const GET = handler(async ({ params }) => {
  const id = idOf(params.id);
  const s = id ? await getSupplier(id) : null;
  return s ? { ok: true, supplier: s } : { ok: false, error: "Supplier not found." };
});
