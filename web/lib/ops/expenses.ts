import "server-only";
import { and, desc, eq, gte, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { expenseSchema } from "@/lib/actions/admin/schemas";
import { issue, rs, type OpResult, type Staff } from "./common";

const { expenses } = schema;

export async function listExpenses(f: { from?: string; to?: string; category?: string } = {}) {
  const where: SQL[] = [];
  if (f.from) where.push(gte(expenses.day, f.from));
  if (f.to) where.push(lte(expenses.day, f.to));
  if (f.category) where.push(eq(expenses.category, f.category));
  const rows = await db.select().from(expenses).where(where.length ? and(...where) : undefined).orderBy(desc(expenses.day), desc(expenses.id)).limit(1000);
  const byCat = new Map<string, number>();
  for (const r of rows) byCat.set(r.category, (byCat.get(r.category) ?? 0) + r.amount);
  return {
    rows,
    total: rows.reduce((a, r) => a + r.amount, 0),
    byCat: [...byCat].sort((a, b) => b[1] - a[1]).map(([category, amount]) => ({ category, amount })),
  };
}

export async function addExpense(me: Staff, input: unknown): Promise<OpResult<{ id: number }>> {
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return issue(parsed.error);
  const v = parsed.data;
  const [r] = await db.insert(expenses).values({ ...v, note: v.note || null, by: me.name }).returning({ id: expenses.id });
  return { ok: true, id: r.id, msg: `${v.category}: Rs ${rs(v.amount)} added.` };
}

export async function deleteExpense(id: number): Promise<OpResult> {
  const r = await db.delete(expenses).where(eq(expenses.id, id)).returning({ id: expenses.id, amount: expenses.amount });
  if (!r.length) return { ok: false, error: "Expense not found." };
  return { ok: true, msg: `Expense of Rs ${rs(r[0].amount)} removed.` };
}

/** Sum of expenses in a range (for the report). */
export async function expenseTotal(from: string, to: string) {
  const [r] = await db.select({ n: sql<number>`coalesce(sum(${expenses.amount}), 0)`.mapWith(Number) }).from(expenses).where(and(gte(expenses.day, from), lte(expenses.day, to)));
  return r.n;
}
