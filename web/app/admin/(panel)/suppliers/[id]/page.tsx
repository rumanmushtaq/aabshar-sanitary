import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin-data";
import { getSupplier } from "@/lib/ops/purchases";
import { todayPk } from "@/lib/ops/common";
import { PageHead } from "@/components/admin/bits";
import { SupplierPaymentRow } from "@/components/admin/money-forms";
import { day, rs } from "@/components/admin/format";

export const metadata: Metadata = { title: "Supplier" };

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const id = Number((await params).id);
  const s = Number.isInteger(id) && id > 0 ? await getSupplier(id) : null;
  if (!s) notFound();
  return (
    <>
      <PageHead crumb={["Suppliers", "/admin/suppliers"]} title={s.name} sub={[s.city, s.phone, s.note].filter(Boolean).join(" · ") || undefined}>
        <Link className="b pri" href={`/admin/purchases/new?supplier=${s.id}`}>New purchase</Link>
      </PageHead>
      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className={"kpi" + (s.owed > 0 ? " warn" : "")}><div className="l">We owe</div><div className="v">{rs(s.owed)}</div><div className="s">Bought minus paid</div></div>
        <div className="kpi"><div className="l">Purchases</div><div className="v">{s.purchases.length}</div><div className="s">Last 100 shown in the khata</div></div>
      </div>
      <div className="stack">
        <section className="card flush">
          <h2 className="h">Pay supplier</h2>
          <SupplierPaymentRow supplierId={s.id} today={todayPk()} />
        </section>
        <section className="card flush">
          <h2 className="h">Khata</h2>
          <div className="tw">
            <table className="t">
              <thead><tr><th>Date</th><th>Ref</th><th>Detail</th><th className="num">Bought</th><th className="num">Paid</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {[...s.khata].reverse().map((k) => (
                  <tr key={k.id}>
                    <td>{day(k.day)}</td>
                    <td className="mono">{k.ref.startsWith("PU-") ? <Link href={`/admin/purchases/${s.purchases.find((p) => p.no === k.ref)?.id ?? ""}`}>{k.ref}</Link> : k.ref}</td>
                    <td>{k.detail}{k.by ? <span className="small muted"> · {k.by}</span> : null}</td>
                    <td className="num">{k.debit ? rs(k.debit) : ""}</td>
                    <td className="num">{k.credit ? rs(k.credit) : ""}</td>
                    <td className="num"><b>{rs(k.balance)}</b></td>
                  </tr>
                ))}
                {!s.khata.length && <tr><td colSpan={6} className="empty">Nothing yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
