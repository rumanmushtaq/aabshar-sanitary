"use server";

import { createDeskOrder } from "@/lib/ops/desk";
import { runOp } from "./run";

/** Order desk: places an order for a dealer shop or a walk-in customer. */
export async function placeDeskOrder(input: unknown) {
  return runOp(undefined, (me) => createDeskOrder(me, input));
}
