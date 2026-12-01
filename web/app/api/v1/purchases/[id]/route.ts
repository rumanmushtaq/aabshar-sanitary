import { handler, idOf } from "@/lib/api";
import { deletePurchase, getPurchase } from "@/lib/ops/purchases";

export const GET = handler(async ({ params }) => {
  const id = idOf(params.id);
  const p = id ? await getPurchase(id) : null;
  return p ? { ok: true, purchase: p } : { ok: false, error: "Purchase not found." };
});

/** DELETE (admin) -> takes its stock back out and removes its khata entries. */
export const DELETE = handler(async ({ params }) => deletePurchase(idOf(params.id) ?? 0), { role: "admin" });
