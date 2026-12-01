import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { requireStaff } from "@/lib/admin-data";
import { profitReport } from "@/lib/ops/reports";
import { NoAccess, PageHead } from "@/components/admin/bits";
import { RangeBar } from "@/components/admin/range-bar";
import { rangeOf } from "@/components/admin/range";
import { PAY_LABEL, day, num, rs } from "@/components/admin/format";

export const metadata: Metadata = { title: "Profit & loss" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function Kpi({ l, v, s, warn }: { l: string; v: string; s?: string; warn?: boolean }) {
  return <div className={"kpi" + (warn ? " warn" : "")}><div className="l">{l}</div><div className="v">{v}</div>{s && <div className="s">{s}</div>}</div>;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 + "%" : "–");

export default async function ReportsPage({ searchParams }: Props) {
  const me = await requireStaff();
  if (me.role !== "admin") return (<><PageHead title="Profit & loss" /><NoAccess /></>);
  const r = rangeOf(await searchParams);
  const p = await profitReport(r.from, r.to);
  return (
    <>
      <PageHead title="Profit & loss" sub={`${day(p.from)} to ${day(p.to)} · cancelled orders left out`}>
        <Link className="b" href={`/admin/expenses?from=${r.from}&to=${r.to}`}>Expenses</Link>
        <Link className="b" href={`/admin/purchases?from=${r.from}&to=${r.to}`}>Purchases</Link>
      </PageHead>
      <RangeBar r={r} base="/admin/reports" />

      <div className="kpis">
        <Kpi l="Net sales" v={rs(p.netSales)} s={`${num(p.orders)} orders · ${num(p.deskOrders)} from the desk`} />
        <Kpi l="Cost of items sold" v={rs(p.cogs)} s="Purchase price of what was sold" />
        <Kpi l="Gross profit" v={rs(p.gross)} s={`${pct(p.gross, p.netSales)} of net sales`} warn={p.gross < 0} />
        <Kpi l="Expenses" v={rs(p.expenses)} s="Rent, salaries, bills…" />
        <Kpi l="Net profit" v={rs(p.net)} s={`${pct(p.net, p.netSales)} of net sales`} warn={p.net < 0} />
      </div>

      {p.salesWithoutCost > 0 && (
        <div className="card" style={{ marginBottom: 14, borderColor: "var(--warn)" }}>
          <p className="small" style={{ margin: 0 }}>
            <b>{rs(p.salesWithoutCost)}</b> of sales are items that had no purchase price when sold, so their cost counts as 0 and profit
            shows too high. Set purchase prices on <Link href="/admin/products">Products</Link> (or record purchases); new sales then use them.
          </p>
        </div>
      )}

      <div className="cols even">
        <section className="card">
          <h2 className="h">Profit and loss</h2>
          <dl className="pl">
            <dt>Items sold</dt><dd>{rs(p.sales)}</dd>
            <dt>Discounts</dt><dd>−{rs(p.discount)}</dd>
            <dt className="b2">Net sales</dt><dd className="b2">{rs(p.netSales)}</dd>
            <dt>Cost of items sold</dt><dd>−{rs(p.cogs)}</dd>
            <dt className="b2">Gross profit</dt><dd className="b2">{rs(p.gross)}</dd>
            {p.expensesByCat.map((c) => <Fragment key={c.category}><dt className="ind">{c.category}</dt><dd>−{rs(c.amount)}</dd></Fragment>)}
            <dt>Expenses</dt><dd>−{rs(p.expenses)}</dd>
            <dt className="b2 big">Net profit</dt><dd className="b2 big" style={{ color: p.net < 0 ? "var(--bad)" : "var(--ok)" }}>{rs(p.net)}</dd>
          </dl>
          <p className="small muted" style={{ margin: "10px 0 0" }}>Delivery fees collected: {rs(p.fee)} (not counted as profit).</p>
        </section>

        <div className="stack">
          <section className="card">
            <h2 className="h">Sales by customer and payment</h2>
            <dl className="pl">
              {p.byKind.map((k) => <Fragment key={k.kind}><dt>{k.kind === "dealer" ? "Dealer shops" : "Home / walk-in"} · {num(k.count)}</dt><dd>{rs(k.total)}</dd></Fragment>)}
              {p.byPay.map((k) => <Fragment key={k.pay}><dt className="ind">{PAY_LABEL[k.pay] ?? k.pay}</dt><dd>{rs(k.total)}</dd></Fragment>)}
            </dl>
          </section>
          <section className="card">
            <h2 className="h">Stock bought and balances</h2>
            <dl className="pl">
              <dt>Purchases in range · {num(p.purchases.count)}</dt><dd>{rs(p.purchases.total)}</dd>
              <dt className="ind">Paid at purchase</dt><dd>{rs(p.purchases.paid)}</dd>
              <dt><Link href="/admin/dealers">Dealers owe us (all time)</Link></dt><dd>{rs(p.dealersOwe)}</dd>
              <dt><Link href="/admin/suppliers">We owe suppliers (all time)</Link></dt><dd>{rs(p.weOweSuppliers)}</dd>
            </dl>
          </section>
        </div>
      </div>

      <section className="card flush" style={{ marginTop: 14 }}>
        <h2 className="h">Most profitable items</h2>
        <div className="tw">
          <table className="t">
            <thead><tr><th>Item</th><th className="num">Pieces</th><th className="num">Sales</th><th className="num">Cost</th><th className="num">Profit</th><th className="num">Margin</th></tr></thead>
            <tbody>
              {p.top.map((t) => (
                <tr key={t.sku}>
                  <td><Link className="rowlink" href={`/admin/products/${encodeURIComponent(t.sku)}`}>{t.name}</Link><div className="small muted mono">{t.sku}</div></td>
                  <td className="num">{num(t.qty)}</td>
                  <td className="num">{rs(t.sales)}</td>
                  <td className="num">{t.noCost ? <span className="muted">not set</span> : rs(t.cost)}</td>
                  <td className="num">{rs(t.profit)}</td>
                  <td className="num">{pct(t.profit, t.sales)}</td>
                </tr>
              ))}
              {!p.top.length && <tr><td colSpan={6} className="empty">No sales in this range.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
