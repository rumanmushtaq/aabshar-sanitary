import "server-only";
import { refresh, updateTag } from "next/cache";
import { TAG } from "@/lib/store";
import type { OpResult, Staff } from "@/lib/ops/common";
import { staffOrError } from "./guard";

/** Server-action wrapper for lib/ops: checks the session (and role), runs the op, refreshes the screen and shop data. */
export async function runOp<T>(role: "admin" | undefined, op: (me: Staff) => Promise<OpResult<T>>): Promise<OpResult<T>> {
  const { me, err } = await staffOrError(role);
  if (err) return err as OpResult<T>;
  const r = await op(me);
  if (r.ok) {
    if (r.catalog) updateTag(TAG.catalog);
    refresh();
  }
  return r;
}
