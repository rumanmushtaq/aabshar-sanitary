import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin-data";
import { getPurchase } from "@/lib/ops/purchases";
import { removePurchase } from "@/lib/actions/admin/purchases";
import { PageHead } from "@/components/admin/bits";
import { ActionButton } from "@/components/admin/ui";
import { day, dayTime, num, rs } from "@/components/admin/format";
import { SPEND_LABEL } from "@/lib/actions/admin/schemas";

export const metadata: Metadata = { title: "Purchase" };

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const id = Number((await params).id);
  const p = Number.isInteger(id) && id > 0 ? await getPurchase(id) : null;
  if (!p) notFound();
  return (
    <>
      <PageHead crumb={["Purchases", "/admin/purchases"]} title={p.no} sub={`${day(p.day)} · ${p.supplierName} · entered by ${p.by ?? "–"} on ${dayTime(p.createdAt)}`}>
        {p.supplierId && <Link className="b" href={`/admin/suppliers/${p.supplierId}`}>Supplier khata</Link>}
        {me.role === "admin" && (
          <ActionButton action={removePurchase.bind(null, p.id)} label="Delete purchase" className="b danger"
            confirm={`Delete ${p.no}? Its pieces come back out of stock and its khata entries are removed. Purchase prices stay as they are.`} />
        )}
      </PageHead>
      <div className="card flush">
        <div className="tw">
          <table className="t">
            <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Cost / pc</th><th className="num">Total</th></tr></thead>
            <tbody>
              {p.items.map((it) => (
                <tr key={it.id}>
                  <td><Link className="rowlink" href={`/admin/products/${encodeURIComponent(it.sku)}`}>{it.name}</Link><div className="small muted mono">{it.sku}</div></td>
                  <td className="num">{num(it.qty)}</td>
                  <td className="num">{rs(it.unitCost)}</td>
                  <td className="num">{rs(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={3} className="num"><b>Total</b></td><td className="num"><b>{rs(p.total)}</b></td></tr>
              <tr><td colSpan={3} className="num">Paid at purchase ({SPEND_LABEL[p.method as keyof typeof SPEND_LABEL] ?? p.method})</td><td className="num">{rs(p.paid)}</td></tr>
            </tfoot>
          </table>
        </div>
      </div>
      {p.note && <p className="small muted">Note: {p.note}</p>}
    </>
  );
}
