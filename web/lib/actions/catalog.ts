"use server";

import { getDealer } from "@/lib/auth";
import { getDealerOnlyProducts } from "@/lib/store";
import type { Product } from "@/lib/data";

/** Dealer-only products for a signed-in dealer; nothing for anyone else. */
export async function myDealerProducts(): Promise<Product[]> {
  return (await getDealer()) ? getDealerOnlyProducts() : [];
}
