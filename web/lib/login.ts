import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "./db";
import { hashSecret, verifySecret } from "./password";

// Staff email + password check, shared by the admin login form and the mobile API.
// 8 wrong tries per email in 15 minutes locks that email. In memory: resets on restart, per server instance.

export const BAD_LOGIN = "Email or password is wrong, or the account is not active.";
const WINDOW_MS = 15 * 60_000;
const MAX_TRIES = 8;
const tries = new Map<string, { n: number; since: number }>();
// Used when the email is unknown, so a wrong email takes as long as a wrong password.
let dummyHash: Promise<string> | null = null;

function isLocked(email: string) {
  const t = tries.get(email);
  if (t && Date.now() - t.since > WINDOW_MS) tries.delete(email);
  return (tries.get(email)?.n ?? 0) >= MAX_TRIES;
}

function fail(email: string) {
  const t = tries.get(email) ?? { n: 0, since: Date.now() };
  tries.set(email, { ...t, n: t.n + 1 });
  return { ok: false as const, error: BAD_LOGIN };
}

/** The active staff user for these credentials, or why not. */
export async function checkStaffLogin(email: string, password: string): Promise<{ ok: true; user: typeof schema.users.$inferSelect } | { ok: false; error: string }> {
  if (isLocked(email)) return { ok: false, error: "Too many tries. Wait 15 minutes and try again." };
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!u || !u.active) {
    dummyHash ??= hashSecret("not-a-real-password");
    await verifySecret(password, await dummyHash);
    return fail(email);
  }
  if (!(await verifySecret(password, u.passwordHash))) return fail(email);
  tries.delete(email);
  return { ok: true, user: u };
}
