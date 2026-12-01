"use server";

import { z } from "zod";
import { addSupplierPayment, createPurchase, deletePurchase, saveSupplier } from "@/lib/ops/purchases";
import { runOp } from "./run";

export async function savePurchase(input: unknown) {
  return runOp(undefined, (me) => createPurchase(me, input));
}

/** Admin only: removes a purchase entered by mistake. */
export async function removePurchase(id: number) {
  if (!z.number().int().positive().safeParse(id).success) return { ok: false as const, error: "Bad request." };
  return runOp("admin", () => deletePurchase(id));
}

export async function saveSupplierAction(input: unknown) {
  return runOp(undefined, () => saveSupplier(input));
}

export async function paySupplier(input: unknown) {
  return runOp(undefined, (me) => addSupplierPayment(me, input));
}
