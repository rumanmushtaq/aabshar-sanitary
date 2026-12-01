import { handler, idOf } from "@/lib/api";
import { deleteExpense } from "@/lib/ops/expenses";

/** DELETE (admin) */
export const DELETE = handler(async ({ params }) => deleteExpense(idOf(params.id) ?? 0), { role: "admin" });
