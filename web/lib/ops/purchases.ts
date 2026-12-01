import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { purchaseSchema, supplierPaymentSchema, supplierSchema } from "@/lib/actions/admin/schemas";
import { guarded, issue, refuse, rs, type OpResult, type Staff } from "./common";

const { suppliers, supplierLedger: sl, purchases, purchaseItems, products } = schema;

// Raw, fully qualified names: drizzle prints columns unqualified inside sql``, which a subquery would misread.
const owed = sql<number>`coalesce((select sum(l.debit) - sum(l.credit) from supplier_ledger l where l.supplier_id = "suppliers"."id"), 0)`.mapWith(Number);

/* ---------- suppliers ---------- */

/** Suppliers with what we still owe each one (khata balance). */
export async function listSuppliers() {
  return db
    .select({ id: suppliers.id, name: suppliers.name, phone: suppliers.phone, city: suppliers.city, note: suppliers.note, active: suppliers.active, owed })
    .from(suppliers)
    .orderBy(desc(suppliers.active), asc(suppliers.name));
}

/** One supplier, its khata with a running balance (oldest first) and its purchases (newest first). */
export async function getSupplier(id: number) {
  const [s] = await db.select({ id: suppliers.id, name: suppliers.name, phone: suppliers.phone, city: suppliers.city, note: suppliers.note, active: suppliers.active, owed }).from(suppliers).where(eq(suppliers.id, id)).limit(1);
  if (!s) return null;
  const [rows, buys] = await Promise.all([
    db.select().from(sl).where(eq(sl.supplierId, id)).orderBy(asc(sl.day), asc(sl.id)),
    db.select().from(purchases).where(eq(purchases.supplierId, id)).orderBy(desc(purchases.day), desc(purchases.id)).limit(100),
  ]);
  let bal = 0;
  const khata = rows.map((r) => ({ id: r.id, day: r.day, ref: r.ref, detail: r.detail, debit: r.debit, credit: r.credit, by: r.by, balance: (bal += r.debit - r.credit) }));
  return { ...s, khata, purchases: buys };
}

export async function saveSupplier(input: unknown): Promise<OpResult<{ id: number }>> {
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) return issue(parsed.error);
  const { id, ...v } = parsed.data;
  const row = { ...v, note: v.note || null };
  if (!id) {
    const [r] = await db.insert(suppliers).values(row).returning({ id: suppliers.id });
    return { ok: true, id: r.id, msg: `${v.name} added.` };
  }
  const r = await db.update(suppliers).set(row).where(eq(suppliers.id, id)).returning({ id: suppliers.id });
  if (!r.length) return { ok: false, error: "Supplier not found." };
  return { ok: true, id, msg: `${v.name} saved.` };
}

/** Money paid to a supplier against what we owe. */
export async function addSupplierPayment(me: Staff, input: unknown): Promise<OpResult> {
  const parsed = supplierPaymentSchema.safeParse(input);
  if (!parsed.success) return issue(parsed.error);
  const v = parsed.data;
  const [s] = await db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).where(eq(suppliers.id, v.supplierId)).limit(1);
  if (!s) return { ok: false, error: "Supplier not found." };
  await db.insert(sl).values({
    supplierId: s.id, day: v.day, ref: "PAY", detail: `Payment (${v.method})${v.note ? " · " + v.note : ""}`, credit: v.amount, by: me.name,
  });
  return { ok: true, msg: `Rs ${rs(v.amount)} paid to ${s.name}.` };
}

/* ---------- purchases ---------- */

/**
 * Records stock bought in. Adds the pieces to stock and, when updateCost is on, moves each product's
 * purchase price to the average of the stock on hand and this buy. For a supplier on file, the total is
 * debited to its khata and anything paid now is credited.
 */
export async function createPurchase(me: Staff, input: unknown): Promise<OpResult<{ id: number; no: string; total: number }>> {
  const parsed = purchaseSchema.safeParse(input);
  if (!parsed.success) return issue(parsed.error);
  const v = parsed.data;

  return guarded(() => db.transaction(async (tx) => {
    let name = v.supplierName;
    if (v.supplierId) {
      const [s] = await tx.select({ name: suppliers.name }).from(suppliers).where(eq(suppliers.id, v.supplierId)).limit(1);
      if (!s) refuse("Supplier not found.", "supplierId");
      name = s.name;
    }
    // Same SKU twice: one line at the average cost.
    const merged = new Map<string, { qty: number; value: number }>();
    for (const l of v.lines) {
      const m = merged.get(l.id) ?? { qty: 0, value: 0 };
      merged.set(l.id, { qty: m.qty + l.qty, value: m.value + l.qty * l.cost });
    }
    const ids = [...merged.keys()].sort();
    const rows = await tx.select().from(products).where(inArray(products.id, ids)).orderBy(asc(products.id)).for("update");
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const id of ids) if (!byId.has(id)) refuse(`${id} is not a product.`, "lines");

    const total = v.lines.reduce((a, l) => a + l.qty * l.cost, 0);
    if (v.paid > total) refuse(`Paid now is more than the total (Rs ${rs(total)}).`, "paid");

    const [p] = await tx.insert(purchases).values({
      no: "PU-" + Date.now().toString(36).toUpperCase(), // replaced below with the id
      supplierId: v.supplierId || null, supplierName: name, day: v.day, total, paid: v.paid, method: v.method, note: v.note || null, by: me.name,
    }).returning({ id: purchases.id });
    const no = "PU-" + String(p.id).padStart(5, "0");
    await tx.update(purchases).set({ no }).where(eq(purchases.id, p.id));

    await tx.insert(purchaseItems).values(v.lines.map((l) => ({
      purchaseId: p.id, sku: l.id, name: byId.get(l.id)!.name, qty: l.qty, unitCost: l.cost, lineTotal: l.qty * l.cost,
    })));

    for (const [id, m] of merged) {
      const r = byId.get(id)!;
      const onHand = Math.max(0, r.stock);
      const cost = !v.updateCost ? r.cost : r.cost && onHand ? Math.round((onHand * r.cost + m.value) / (onHand + m.qty)) : Math.round(m.value / m.qty);
      await tx.update(products).set({ stock: sql`${products.stock} + ${m.qty}`, cost, updatedAt: new Date() }).where(eq(products.id, id));
    }

    if (v.supplierId) {
      await tx.insert(sl).values({ supplierId: v.supplierId, day: v.day, ref: no, detail: "Purchase", debit: total, by: me.name });
      if (v.paid) await tx.insert(sl).values({ supplierId: v.supplierId, day: v.day, ref: no, detail: `Paid with purchase (${v.method})`, credit: v.paid, by: me.name });
    }
    return { ok: true as const, id: p.id, no, total, catalog: true, msg: `Purchase ${no} saved, Rs ${rs(total)}. Stock added.` };
  }));
}

/**
 * Removes a purchase entered by mistake: takes its pieces back out of stock (not below 0) and removes its
 * khata entries. Purchase prices already averaged are left as they are.
 */
export async function deletePurchase(id: number): Promise<OpResult> {
  return guarded(() => db.transaction(async (tx) => {
    const [p] = await tx.select().from(purchases).where(eq(purchases.id, id)).for("update").limit(1);
    if (!p) refuse("Purchase not found.");
    const items = await tx.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, id));
    for (const it of items)
      await tx.update(products).set({ stock: sql`greatest(${products.stock} - ${it.qty}, 0)`, updatedAt: new Date() }).where(eq(products.id, it.sku));
    if (p.supplierId) await tx.delete(sl).where(and(eq(sl.supplierId, p.supplierId), eq(sl.ref, p.no)));
    await tx.delete(purchases).where(eq(purchases.id, id));
    return { ok: true as const, catalog: true, msg: `${p.no} removed and its stock taken back out.` };
  }));
}

export type PurchaseFilter = { from?: string; to?: string; supplierId?: number };

/** Purchases in a date range, newest first, with how many items each has. */
export async function listPurchases(f: PurchaseFilter = {}) {
  const where: SQL[] = [];
  if (f.from) where.push(gte(purchases.day, f.from));
  if (f.to) where.push(lte(purchases.day, f.to));
  if (f.supplierId) where.push(eq(purchases.supplierId, f.supplierId));
  return db
    .select({
      id: purchases.id, no: purchases.no, day: purchases.day, supplierId: purchases.supplierId, supplierName: purchases.supplierName,
      total: purchases.total, paid: purchases.paid, method: purchases.method, by: purchases.by,
      pcs: sql<number>`(select coalesce(sum(pi.qty), 0) from purchase_items pi where pi.purchase_id = "purchases"."id")`.mapWith(Number),
    })
    .from(purchases)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(purchases.day), desc(purchases.id))
    .limit(500);
}

export async function getPurchase(id: number) {
  const [p] = await db.select().from(purchases).where(eq(purchases.id, id)).limit(1);
  if (!p) return null;
  const items = await db.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, id)).orderBy(asc(purchaseItems.id));
  return { ...p, items };
}
