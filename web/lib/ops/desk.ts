import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { toProduct } from "@/lib/store";
import { insertOrder, ledgerBalance } from "@/lib/orders";
import { unitPrice } from "@/lib/pricing";
import type { FinishId } from "@/lib/data";
import { deskOrderSchema } from "@/lib/actions/admin/schemas";
import { guarded, issue, refuse, rs, todayPk, type OpResult, type Staff } from "./common";

const { products, dealers, orderItems, orderEvents, ledger } = schema;

/** Every product for the order desk search, hidden and dealer-only ones included, with cost and stock. */
export async function deskProducts() {
  const rows = await db.select().from(products).orderBy(asc(products.sort), asc(products.id));
  return rows.map((r) => ({
    id: r.id, name: r.name, nameUr: r.nameUr, cat: r.cat, tags: r.tags ?? "", img: r.img ?? r.cimg,
    fins: r.fins, price: r.price, slabs: [r.slabs[0], r.slabs[1], r.slabs[2]] as [number, number, number],
    carton: r.carton, cost: r.cost, stock: r.stock, active: r.active, dealerOnly: r.dealerOnly,
  }));
}
export type DeskProduct = Awaited<ReturnType<typeof deskProducts>>[number];

/** Active dealer shops with their khata balance and credit left. */
export async function deskDealers() {
  const rows = await db
    .select({
      id: dealers.id, name: dealers.name, city: dealers.city, phone: dealers.phone, tier: dealers.tier, creditLimit: dealers.creditLimit,
      // Raw, fully qualified names: drizzle prints columns unqualified inside sql``, which a subquery would misread.
      balance: sql<number>`coalesce((select sum(l.debit) - sum(l.credit) from ledger l where l.dealer_id = "dealers"."id"), 0)`.mapWith(Number),
    })
    .from(dealers)
    .where(eq(dealers.active, true))
    .orderBy(asc(dealers.name));
  return rows.map((d) => ({ ...d, available: Math.max(0, d.creditLimit - d.balance) }));
}
export type DeskDealer = Awaited<ReturnType<typeof deskDealers>>[number];

/**
 * Places an order from the order desk for a dealer shop or a walk-in customer.
 * Prices default to the dealer slab (dealer) or home price (walk-in) and can be overridden per line.
 * Stock goes down; each line keeps the purchase price for profit. For a dealer, the order is debited
 * to the khata and anything paid now is credited, so the khata shows what is still owed.
 */
export async function createDeskOrder(me: Staff, input: unknown): Promise<OpResult<{ id: number; no: string; total: number }>> {
  const parsed = deskOrderSchema.safeParse(input);
  if (!parsed.success) return issue(parsed.error);
  const v = parsed.data;
  const mode = v.customer === "dealer" ? "dealer" : "retail";

  return guarded(() => db.transaction(async (tx) => {
    let dealer: typeof schema.dealers.$inferSelect | undefined;
    if (mode === "dealer") {
      [dealer] = await tx.select().from(dealers).where(eq(dealers.id, v.dealerId)).for("update").limit(1);
      if (!dealer?.active) refuse("Pick an active dealer shop.", "dealerId");
    }

    const ids = [...new Set(v.lines.map((l) => l.id))].sort();
    const rows = await tx.select().from(products).where(inArray(products.id, ids)).orderBy(asc(products.id)).for("update");
    const byId = new Map(rows.map((r) => [r.id, r]));

    const lines = v.lines.map((l, i) => {
      const r = byId.get(l.id);
      if (!r) refuse(`${l.id} is not a product.`, `lines.${i}.id`);
      const fin = (l.fin || (r.fins[0] ?? "")) as FinishId | "";
      if (r.fins.length ? !r.fins.includes(fin) : fin !== "") refuse(`${l.id} does not come in that finish.`, `lines.${i}.fin`);
      const unit = l.price ?? Math.round(unitPrice(toProduct(r), fin, l.qty, mode));
      return { r, fin, qty: l.qty, unit, total: unit * l.qty };
    });

    const want = new Map<string, number>();
    for (const l of lines) want.set(l.r.id, (want.get(l.r.id) ?? 0) + l.qty);
    const short = [...want].filter(([id, q]) => q > byId.get(id)!.stock);
    if (short.length && !v.allowShort)
      refuse(`Not enough stock: ${short.map(([id, q]) => `${id} (want ${q}, have ${byId.get(id)!.stock})`).join(", ")}. Tick "Sell even if stock is short" to go ahead.`, "lines");

    const sub = lines.reduce((a, l) => a + l.total, 0);
    if (v.discount > sub) refuse("Discount is more than the items total.", "discount");
    const total = sub - v.discount + v.fee;
    if (v.paid > total) refuse(`Paid now is more than the total (Rs ${rs(total)}).`, "paid");

    for (const [id, q] of want)
      await tx.update(products).set({ stock: sql`greatest(${products.stock} - ${q}, 0)`, updatedAt: new Date() }).where(eq(products.id, id));

    const order = await insertOrder(tx, {
      kind: mode,
      dealerId: dealer?.id ?? null,
      status: v.status,
      lang: "en",
      name: dealer?.name ?? (v.name || "Walk-in customer"),
      phone: dealer?.phone ?? v.phone.replace(/[^0-9+]/g, ""),
      email: null,
      city: dealer?.city ?? (v.city || "Gujranwala"),
      area: "",
      addr: v.addr || (v.fee ? "" : "Counter sale"),
      mark: null,
      speed: "desk",
      pay: v.pay,
      promo: null,
      subtotal: sub,
      discount: v.discount,
      fee: v.fee,
      total,
      cartons: Math.round(lines.reduce((a, l) => a + l.qty / l.r.carton, 0)),
      source: "desk",
      paid: v.paid,
      note: v.note || null,
    });

    await tx.insert(orderItems).values(lines.map((l) => ({
      orderId: order.id, sku: l.r.id, name: l.r.name, fin: l.fin, qty: l.qty, unitPrice: l.unit, unitCost: l.r.cost, lineTotal: l.total,
    })));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "confirmed", note: "Order desk", by: me.name });
    if (v.status === "delivered") await tx.insert(orderEvents).values({ orderId: order.id, status: "delivered", by: me.name });

    let warn = "";
    if (dealer) {
      const day = todayPk();
      await tx.insert(ledger).values({ dealerId: dealer.id, day, ref: order.no, detail: "Order (desk)", debit: total });
      if (v.paid) await tx.insert(ledger).values({ dealerId: dealer.id, day, ref: order.no, detail: `Paid with order (${v.pay})`, credit: v.paid });
      const bal = await ledgerBalance(tx, dealer.id);
      if (bal > dealer.creditLimit) warn = ` Khata is now Rs ${rs(bal)}, over the Rs ${rs(dealer.creditLimit)} limit.`;
    }
    return { ok: true as const, id: order.id, no: order.no, total, catalog: true, msg: `Order ${order.no} placed, Rs ${rs(total)}.${warn}` };
  }));
}
