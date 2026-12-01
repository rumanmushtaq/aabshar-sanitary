import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin-data";
import { listPurchases } from "@/lib/ops/purchases";
import { PageHead } from "@/components/admin/bits";
import { RangeBar } from "@/components/admin/range-bar";
import { rangeOf } from "@/components/admin/range";
import { day, num, rs } from "@/components/admin/format";

export const metadata: Metadata = { title: "Purchases" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PurchasesPage({ searchParams }: Props) {
  await requireStaff();
  const r = rangeOf(await searchParams);
  const rows = await listPurchases({ from: r.from, to: r.to });
  const total = rows.reduce((a, x) => a + x.total, 0);
  const paid = rows.reduce((a, x) => a + x.paid, 0);
  return (
    <>
      <PageHead title="Purchases" sub={`${num(rows.length)} purchases · ${rs(total)} bought · ${rs(paid)} paid at purchase`}>
        <Link className="b" href="/admin/suppliers">Suppliers</Link>
        <Link className="b pri" href="/admin/purchases/new">New purchase</Link>
      </PageHead>
      <RangeBar r={r} base="/admin/purchases" />
      <div className="card flush">
        <div className="tw">
          <table className="t">
            <thead><tr><th>No.</th><th>Date</th><th>Supplier</th><th className="num">Pieces</th><th className="num">Total</th><th className="num">Paid</th><th>By</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><Link className="rowlink mono" href={`/admin/purchases/${p.id}`}>{p.no}</Link></td>
                  <td>{day(p.day)}</td>
                  <td>{p.supplierId ? <Link href={`/admin/suppliers/${p.supplierId}`}>{p.supplierName}</Link> : p.supplierName}</td>
                  <td className="num">{num(p.pcs)}</td>
                  <td className="num">{rs(p.total)}</td>
                  <td className="num">{rs(p.paid)}</td>
                  <td className="small muted">{p.by}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7} className="empty">No purchases in this range. <Link href="/admin/purchases/new">Record one</Link>.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
