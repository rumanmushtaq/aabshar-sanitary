import { handler } from "@/lib/api";
import { getTaxonomy } from "@/lib/store";

/** GET -> { ok, departments: [{ slug, name, nameUr, img, cats }], catUr } */
export const GET = handler(async () => {
  const t = await getTaxonomy();
  return { ok: true, departments: t.depts, catUr: t.catUr };
});
