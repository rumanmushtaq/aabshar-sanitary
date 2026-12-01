import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin-data";
import { deskProducts } from "@/lib/ops/desk";
import { listSuppliers } from "@/lib/ops/purchases";
import { todayPk } from "@/lib/ops/common";
import { PageHead, one } from "@/components/admin/bits";
import { PurchaseForm } from "@/components/admin/purchase-form";

export const metadata: Metadata = { title: "New purchase" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewPurchasePage({ searchParams }: Props) {
  await requireStaff();
  const [products, suppliers, sp] = await Promise.all([deskProducts(), listSuppliers(), searchParams]);
  const sid = Number(one(sp.supplier)) || 0;
  return (
    <>
      <PageHead crumb={["Purchases", "/admin/purchases"]} title="New purchase" sub="Stock bought in. Saving adds the pieces to stock." />
      <PurchaseForm products={products} suppliers={suppliers.filter((s) => s.active)} today={todayPk()} supplierId={sid} />
    </>
  );
}
