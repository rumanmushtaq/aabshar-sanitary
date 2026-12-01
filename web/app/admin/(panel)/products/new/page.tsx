import type { Metadata } from "next";
import { listImages, requireStaff } from "@/lib/admin-data";
import { getTaxonomy } from "@/lib/store";
import { PageHead, one } from "@/components/admin/bits";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = { title: "Add product" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewProductPage({ searchParams }: Props) {
  await requireStaff();
  const [tax, images, sp] = await Promise.all([getTaxonomy(), listImages(), searchParams]);
  const cat = one(sp.cat).slice(0, 60);
  return (
    <>
      <PageHead crumb={["Products", "/admin/products"]} title="Add product" sub={cat ? `In ${cat}` : undefined} />
      <ProductForm mode="create" depts={tax.depts} images={images} cat={cat} />
    </>
  );
}
