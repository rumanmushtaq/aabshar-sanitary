"use server";

import { refresh, updateTag } from "next/cache";
import { and, count, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { TAG } from "@/lib/store";
import { listImages } from "@/lib/admin-data";
import { slugOf } from "@/lib/taxonomy";
import { categorySchema, deptSchema, type ActionResult } from "./schemas";
import { firstIssue, isUnique, staffOrError } from "./guard";

const { departments, categories, products } = schema;
const orNull = (s: string) => (s ? s : null);

function done(msg: string, alsoCatalog = false): { ok: true; msg: string } {
  updateTag(TAG.tax);
  if (alsoCatalog) updateTag(TAG.catalog);
  refresh();
  return { ok: true, msg };
}

/** Adds a department (slug from the name) or saves one. The slug never changes, so shop links keep working. */
export async function saveDepartment(input: unknown): Promise<ActionResult> {
  const { err } = await staffOrError();
  if (err) return err;
  const parsed = deptSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const v = parsed.data;
  if (!(await listImages()).includes(v.img)) return { ok: false, error: "Photo: upload one or pick one from the list." };
  const row = { name: v.name, nameUr: orNull(v.nameUr), img: v.img, sort: v.sort };

  if (!v.slug) {
    const slug = slugOf(v.name);
    try {
      await db.insert(departments).values({ slug, ...row });
    } catch (e) {
      if (isUnique(e)) return { ok: false, error: `A department called “${v.name}” already exists.` };
      throw e;
    }
    return { ...done(`${v.name} added.`), id: slug };
  }
  const saved = await db.update(departments).set(row).where(eq(departments.slug, v.slug)).returning({ slug: departments.slug });
  if (!saved.length) return { ok: false, error: "Department not found." };
  return done(`${v.name} saved.`);
}

/** Removes an empty department. */
export async function deleteDepartment(slug: string): Promise<ActionResult> {
  const { err } = await staffOrError();
  if (err) return err;
  if (!z.string().min(1).max(60).safeParse(slug).success) return { ok: false, error: "Bad request." };
  const [{ n }] = await db.select({ n: count() }).from(categories).where(eq(categories.dept, slug));
  if (n > 0) return { ok: false, error: `Remove or move its ${n} ${n === 1 ? "category" : "categories"} first.` };
  await db.delete(departments).where(eq(departments.slug, slug));
  return done("Department removed.");
}

/**
 * Adds a category (id 0) or saves one. Renaming also renames it on its products, unless another
 * department still lists the old name (then those products stay there).
 */
export async function saveCategory(input: unknown): Promise<ActionResult> {
  const { err } = await staffOrError();
  if (err) return err;
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const v = parsed.data;
  const [dept] = await db.select({ slug: departments.slug }).from(departments).where(eq(departments.slug, v.dept)).limit(1);
  if (!dept) return { ok: false, error: "Pick a department." };
  const row = { dept: v.dept, name: v.name, nameUr: orNull(v.nameUr), sort: v.sort };

  try {
    if (!v.id) {
      await db.insert(categories).values(row);
      return done(`${v.name} added.`);
    }
    const renamed = await db.transaction(async (tx) => {
      const [old] = await tx.select().from(categories).where(eq(categories.id, v.id)).limit(1);
      if (!old) return null;
      await tx.update(categories).set(row).where(eq(categories.id, v.id));
      if (old.name === v.name) return false;
      const [{ n }] = await tx.select({ n: count() }).from(categories).where(eq(categories.name, old.name));
      if (n === 0) await tx.update(products).set({ cat: v.name, updatedAt: new Date() }).where(eq(products.cat, old.name));
      return true;
    });
    if (renamed === null) return { ok: false, error: "Category not found." };
    return done(`${v.name} saved.`, renamed);
  } catch (e) {
    if (isUnique(e)) return { ok: false, error: `This department already has “${v.name}”.` };
    throw e;
  }
}

/** Removes a category no product uses (or whose name another department still lists). */
export async function deleteCategory(id: number): Promise<ActionResult> {
  const { err } = await staffOrError();
  if (err) return err;
  if (!z.number().int().positive().safeParse(id).success) return { ok: false, error: "Bad request." };
  const [c] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!c) return { ok: false, error: "Category not found." };
  const [{ others }] = await db.select({ others: count() }).from(categories).where(and(eq(categories.name, c.name), ne(categories.id, id)));
  if (!others) {
    const [{ n }] = await db.select({ n: count() }).from(products).where(eq(products.cat, c.name));
    if (n > 0) return { ok: false, error: `${n} ${n === 1 ? "product uses" : "products use"} it. Move them to another category first.` };
  }
  await db.delete(categories).where(eq(categories.id, id));
  return done(`${c.name} removed.`);
}
