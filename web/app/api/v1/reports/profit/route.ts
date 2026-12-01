import { handler } from "@/lib/api";
import { rangeSchema } from "@/lib/actions/admin/schemas";
import { profitReport } from "@/lib/ops/reports";

/** GET ?from=YYYY-MM-DD&to=YYYY-MM-DD (admin) -> profit and loss for those days. */
export const GET = handler(async ({ req }) => {
  const sp = req.nextUrl.searchParams;
  const r = rangeSchema.safeParse({ from: sp.get("from"), to: sp.get("to") });
  if (!r.success) return { ok: false, error: "Send from and to as YYYY-MM-DD." };
  return { ok: true, report: await profitReport(r.data.from, r.data.to) };
}, { role: "admin" });
