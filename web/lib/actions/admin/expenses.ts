"use server";

import { z } from "zod";
import { addExpense, deleteExpense } from "@/lib/ops/expenses";
import { runOp } from "./run";

export async function saveExpense(input: unknown) {
  return runOp(undefined, (me) => addExpense(me, input));
}

/** Admin only. */
export async function removeExpense(id: number) {
  if (!z.number().int().positive().safeParse(id).success) return { ok: false as const, error: "Bad request." };
  return runOp("admin", () => deleteExpense(id));
}
