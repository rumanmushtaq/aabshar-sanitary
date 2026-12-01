import { body, handler } from "@/lib/api";
import { addExpense, listExpenses } from "@/lib/ops/expenses";

const day = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

/** GET ?from=&to=&category= -> { ok, rows, total, byCat } */
export const GET = handler(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  return { ok: true, ...(await listExpenses({ from: day(sp.get("from")), to: day(sp.get("to")), category: sp.get("category") ?? undefined })) };
});

/** POST { day, category, amount, method, note } -> { ok, id } */
export const POST = handler(async ({ me, req }) => addExpense(me, await body(req)));
