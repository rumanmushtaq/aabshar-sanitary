import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin-data";
import { listExpenses } from "@/lib/ops/expenses";
import { removeExpense } from "@/lib/actions/admin/expenses";
import { SPEND_LABEL } from "@/lib/actions/admin/schemas";
import { PageHead } from "@/components/admin/bits";
import { ActionButton } from "@/components/admin/ui";
import { ExpenseHead, ExpenseRow } from "@/components/admin/money-forms";
import { RangeBar } from "@/components/admin/range-bar";
import { rangeOf } from "@/components/admin/range";
import { day, rs } from "@/components/admin/format";

export const metadata: Metadata = { title: "Expenses" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ExpensesPage({ searchParams }: Props) {
  const me = await requireStaff();
  const r = rangeOf(await searchParams);
  const { rows, total, byCat } = await listExpenses({ from: r.from, to: r.to });
  return (
    <>
      <PageHead title="Expenses" sub={`${rs(total)} spent in this range · stock bought goes under Purchases, not here`} />
      <RangeBar r={r} base="/admin/expenses" />
      <div className="stack">
        <section className="card flush">
          <h2 className="h">Add expense</h2>
          <ExpenseHead />
          <ExpenseRow today={r.today} />
        </section>
        {byCat.length > 0 && (
          <section className="card">
            <h2 className="h">By category</h2>
            <div className="catbars">
              {byCat.map((c) => (
                <div key={c.category}>
                  <span>{c.category}</span>
                  <span className="bar"><i style={{ width: `${Math.max(2, (c.amount / byCat[0].amount) * 100)}%` }} /></span>
                  <b>{rs(c.amount)}</b>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="card flush">
          <div className="tw">
            <table className="t">
              <thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Paid by</th><th className="num">Amount</th><th>By</th>{me.role === "admin" && <th></th>}</tr></thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id}>
                    <td>{day(x.day)}</td>
                    <td>{x.category}</td>
                    <td>{x.note}</td>
                    <td>{SPEND_LABEL[x.method as keyof typeof SPEND_LABEL] ?? x.method}</td>
                    <td className="num">{rs(x.amount)}</td>
                    <td className="small muted">{x.by}</td>
                    {me.role === "admin" && <td className="num"><ActionButton action={removeExpense.bind(null, x.id)} label="Delete" className="b sm ghost" confirm={`Delete this ${x.category} expense of ${rs(x.amount)}?`} /></td>}
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="empty">No expenses in this range.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
