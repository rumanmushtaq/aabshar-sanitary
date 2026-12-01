// Departments and the categories inside them, as stored in the departments / categories tables
// (admin: /admin/categories). A product's `cat` is one category name.
// A category name may sit in two departments (e.g. "Sink mixers" in Taps and in Kitchen).

import type { Lang } from "./i18n/config";

export type Dept = { slug: string; name: string; nameUr?: string; img: string; cats: string[] };

/** Departments in menu order, plus Urdu for category names entered in admin. */
export type Taxonomy = { depts: Dept[]; catUr: Record<string, string> };

/** URL slug for a department or category name: "Toilets / WC" -> "toilets-wc". */
export const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Every category name, in menu order, without repeats. */
export const allCats = (tax: Taxonomy): string[] => [...new Set(tax.depts.flatMap((d) => d.cats))];

/** First department of a category (for breadcrumbs). */
export const deptOf = (tax: Taxonomy, cat: string): Dept | undefined => tax.depts.find((d) => d.cats.includes(cat));

/**
 * Display name of a department or category: on Urdu pages the admin-entered Urdu, then the shop
 * dictionary (t), then English.
 */
export function taxName(tax: Taxonomy, lang: Lang, t: (s: string) => string) {
  const deptUr = Object.fromEntries(tax.depts.filter((d) => d.nameUr).map((d) => [d.name, d.nameUr!]));
  return (name: string) => (lang === "ur" ? (deptUr[name] ?? tax.catUr[name] ?? t(name)) : name);
}
