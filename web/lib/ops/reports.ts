import "server-only";
import { and, desc, eq, gte, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { listExpenses } from "./expenses";

const { orders, orderItems, purchases, ledger, supplierLedger } = schema;

/** Order day in Pakistan time. Fully qualified, as it is also used in a join. */
const day = sql`("orders"."created_at" at time zone 'Asia/Karachi')::date`;
const n = (x: unknown) => Number(x ?? 0);

/**
 * Profit and loss for a date range (both days included, Pakistan time). Cancelled orders are left out.
 * Gross profit = items sold − discounts − purchase price of the items. Net profit = gross − expenses.
 * Delivery fees are shown on their own and not counted as profit.
 */
export async function profitReport(from: string, to: string) {
  const inRange = and(ne(orders.status, "cancelled"), gte(day, sql`${from}::date`), lte(day, sql`${to}::date`));

  const [o] = await db
    .select({
      orders: sql`count(*)`,
      total: sql`coalesce(sum(${orders.total}), 0)`,
      discount: sql`coalesce(sum(${orders.discount}), 0)`,
      fee: sql`coalesce(sum(${orders.fee}), 0)`,
      desk: sql`count(*) filter (where ${orders.source} = 'desk')`,
    })
    .from(orders)
    .where(inRange);

  const lineBase = db
    .select({
      sku: orderItems.sku,
      name: sql<string>`max(${orderItems.name})`,
      qty: sql`sum(${orderItems.qty})`,
      sales: sql`sum(${orderItems.lineTotal})`,
      cost: sql`sum(${orderItems.qty} * ${orderItems.unitCost})`,
      noCost: sql`sum(case when ${orderItems.unitCost} = 0 then ${orderItems.lineTotal} else 0 end)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(inRange)
    .groupBy(orderItems.sku);
  const items = (await lineBase).map((r) => ({ sku: r.sku, name: r.name, qty: n(r.qty), sales: n(r.sales), cost: n(r.cost), noCost: n(r.noCost) }));

  const [byKind, byPay, buys, exp, owedToUs, weOwe] = await Promise.all([
    db.select({ k: orders.kind, total: sql`sum(${orders.total})`, count: sql`count(*)` }).from(orders).where(inRange).groupBy(orders.kind),
    db.select({ k: orders.pay, total: sql`sum(${orders.total})` }).from(orders).where(inRange).groupBy(orders.pay).orderBy(desc(sql`sum(${orders.total})`)),
    db.select({ total: sql`coalesce(sum(${purchases.total}), 0)`, paid: sql`coalesce(sum(${purchases.paid}), 0)`, count: sql`count(*)` }).from(purchases).where(and(gte(purchases.day, from), lte(purchases.day, to))),
    listExpenses({ from, to }),
    db.select({ v: sql`coalesce(sum(${ledger.debit}) - sum(${ledger.credit}), 0)` }).from(ledger),
    db.select({ v: sql`coalesce(sum(${supplierLedger.debit}) - sum(${supplierLedger.credit}), 0)` }).from(supplierLedger),
  ]);

  const sales = items.reduce((a, i) => a + i.sales, 0);
  const cogs = items.reduce((a, i) => a + i.cost, 0);
  const discount = n(o.discount);
  const gross = sales - discount - cogs;
  return {
    from, to,
    orders: n(o.orders),
    deskOrders: n(o.desk),
    billed: n(o.total),
    sales, discount, netSales: sales - discount, fee: n(o.fee),
    cogs, gross,
    expenses: exp.total,
    expensesByCat: exp.byCat,
    net: gross - exp.total,
    /** Sales of items with no purchase price recorded (their profit is overstated). */
    salesWithoutCost: items.reduce((a, i) => a + i.noCost, 0),
    byKind: byKind.map((r) => ({ kind: r.k, total: n(r.total), count: n(r.count) })),
    byPay: byPay.map((r) => ({ pay: r.k, total: n(r.total) })),
    purchases: { count: n(buys[0].count), total: n(buys[0].total), paid: n(buys[0].paid) },
    /** All-time balances, not limited to the range. */
    dealersOwe: n(owedToUs[0].v),
    weOweSuppliers: n(weOwe[0].v),
    top: items
      .map((i) => ({ ...i, profit: i.sales - i.cost }))
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 15),
  };
}
export type ProfitReport = Awaited<ReturnType<typeof profitReport>>;
