import "server-only";

// Business operations shared by the admin screens (server actions) and the mobile API (/api/v1).
// Each takes the signed-in staff user and raw input, validates it, and returns a plain result.
// Callers refresh cached shop data when `catalog` is true (stock or prices changed).

export type Staff = { id: number; name: string; role: "admin" | "staff" };

export type OpOk<T = object> = { ok: true; msg?: string; catalog?: boolean } & T;
export type OpFail = { ok: false; error: string; field?: string };
export type OpResult<T = object> = OpOk<T> | OpFail;

/** First zod issue as a failure, with the field path for forms. */
export function issue(e: { issues: { message: string; path: PropertyKey[] }[] }): OpFail {
  const i = e.issues[0];
  return { ok: false, error: i?.message ?? "Check the form and try again.", field: i?.path.join(".") || undefined };
}

/** Thrown inside a transaction to roll it back and return a failure. */
export class Refused extends Error {
  constructor(readonly result: OpFail) {
    super(result.error);
  }
}
export function refuse(error: string, field?: string): never {
  throw new Refused({ ok: false, error, field });
}

/** Runs fn, turning a Refused into its failure result. */
export async function guarded<T>(fn: () => Promise<OpResult<T>>): Promise<OpResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Refused) return e.result;
    throw e;
  }
}

/** Today's date in Pakistan, YYYY-MM-DD. */
export const todayPk = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

/** Rupees for messages: 12,500. */
export const rs = (n: number) => Math.round(n).toLocaleString("en-PK");
