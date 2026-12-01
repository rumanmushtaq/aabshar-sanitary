import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin-data";
import { listSuppliers } from "@/lib/ops/purchases";
import { PageHead } from "@/components/admin/bits";
import { SupplierHead, SupplierRow } from "@/components/admin/money-forms";
import { rs } from "@/components/admin/format";

export const metadata: Metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  await requireStaff();
  const rows = await listSuppliers();
  const owed = rows.reduce((a, s) => a + s.owed, 0);
  return (
    <>
      <PageHead crumb={["Purchases", "/admin/purchases"]} title="Suppliers" sub={`${rows.length} suppliers · we owe ${rs(owed)} in total`}>
        <Link className="b pri" href="/admin/purchases/new">New purchase</Link>
      </PageHead>
      <div className="stack">
        <section className="card flush">
          <h2 className="h">Balances</h2>
          <div className="tw">
            <table className="t">
              <thead><tr><th>Supplier</th><th>City</th><th>Phone</th><th className="num">We owe</th><th></th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={s.active ? undefined : "off"}>
                    <td><Link className="rowlink" href={`/admin/suppliers/${s.id}`}>{s.name}</Link></td>
                    <td>{s.city}</td>
                    <td className="mono">{s.phone}</td>
                    <td className="num" style={s.owed > 0 ? { fontWeight: 600, color: "var(--warn)" } : undefined}>{rs(s.owed)}</td>
                    <td className="num"><Link className="b sm" href={`/admin/suppliers/${s.id}`}>Khata & pay</Link></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={5} className="empty">No suppliers yet. Add the first one below.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card flush">
          <h2 className="h">Edit suppliers</h2>
          <SupplierHead />
          {rows.map((s) => <SupplierRow key={s.id} value={{ id: s.id, name: s.name, phone: s.phone, city: s.city, note: s.note ?? "", active: s.active }} />)}
          <SupplierRow />
        </section>
      </div>
    </>
  );
}
