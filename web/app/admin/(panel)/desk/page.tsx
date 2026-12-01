import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin-data";
import { deskDealers, deskProducts } from "@/lib/ops/desk";
import { PageHead } from "@/components/admin/bits";
import { OrderDesk } from "@/components/admin/desk";

export const metadata: Metadata = { title: "Order desk" };

export default async function DeskPage() {
  await requireStaff();
  const [products, dealers] = await Promise.all([deskProducts(), deskDealers()]);
  return (
    <>
      <PageHead title="Order desk" sub="Counter sales and phone orders for dealer shops and walk-in customers. Stock goes down when you place the order.">
        <Link className="b" href="/admin/orders">All orders</Link>
      </PageHead>
      <OrderDesk products={products} dealers={dealers} />
    </>
  );
}
