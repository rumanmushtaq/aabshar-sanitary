"use server";

import { changeOrderStatus } from "@/lib/ops/orders";
import { runOp } from "./run";

/** Moves an order to a new status (see changeOrderStatus). */
export async function setOrderStatus(input: unknown) {
  return runOp(undefined, (me) => changeOrderStatus(me, input));
}
