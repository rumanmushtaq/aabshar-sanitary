import type { Metadata } from "next";
import Link from "next/link";
import { getCategoryTree, listImages, requireStaff } from "@/lib/admin-data";
import { PageHead } from "@/components/admin/bits";
import { CatHead, CatRow, DeptRow } from "@/components/admin/category-forms";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireStaff();
  const [{ depts, orphans }, images] = await Promise.all([getCategoryTree(), listImages()]);
  const opts = depts.map((d) => ({ slug: d.slug, name: d.name }));
  const total = depts.reduce((a, d) => a + d.cats.length, 0);
  // New rows go to the end of their list.
  const next = (sorts: number[]) => (sorts.length ? Math.max(...sorts) : 0) + 10;
  return (
    <>
      <PageHead
        title="Categories"
        sub={`${depts.length} departments · ${total} categories · shown in the shop menu, sidebar and homepage`}
      >
        <a className="b" href="#new-dept">New department</a>
        <Link className="b pri" href="/admin/products/new">Add product</Link>
      </PageHead>

      <div className="card" style={{ marginBottom: 14 }}>
        <p className="small muted" style={{ margin: 0 }}>
          <b>New category:</b> type its name in the last row of a department and press “Add category”, then use
          “+ Product” to add products to it. Categories with no products stay out of the shop sidebar until a
          product is added. Renaming a category also renames it on its products. Leave the Urdu name empty to use
          the English name on Urdu pages.
        </p>
      </div>

      <nav className="jump" aria-label="Departments">
        {depts.map((d) => <a key={d.slug} className="b sm" href={"#d-" + d.slug}>{d.name} <span className="muted">{d.cats.length}</span></a>)}
      </nav>

      {orphans.length > 0 && (
        <div className="card" style={{ marginBottom: 14, borderColor: "var(--warn)" }}>
          <p className="small" style={{ margin: 0 }}>
            <b>Not in the menu:</b> products use {orphans.map((o) => `“${o.name}” (${o.products})`).join(", ")}, which no
            department lists. Add a category with the same name, or move those products to another category.
          </p>
        </div>
      )}

      {depts.map((d) => (
        <section key={d.slug} className="card flush dept-card" id={"d-" + d.slug}>
          <DeptRow value={{ slug: d.slug, name: d.name, nameUr: d.nameUr ?? "", img: d.img, sort: d.sort }} images={images} />
          <CatHead />
          {d.cats.map((c) => (
            <CatRow key={c.id} value={{ id: c.id, dept: c.dept, name: c.name, nameUr: c.nameUr ?? "", sort: c.sort }} products={c.products} dept={d.slug} depts={opts} />
          ))}
          <CatRow dept={d.slug} depts={opts} sort={next(d.cats.map((c) => c.sort))} />
        </section>
      ))}

      <section className="card flush dept-card" id="new-dept">
        <h2 className="h">New department</h2>
        <p className="small muted" style={{ margin: "4px 16px 8px" }}>Give it a name and a photo. Then add its categories in the card that appears above.</p>
        <DeptRow images={images} sort={next(depts.map((d) => d.sort))} />
      </section>
    </>
  );
}
