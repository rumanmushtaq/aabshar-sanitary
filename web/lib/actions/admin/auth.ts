"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { endAdminSession, hashSecret, startAdminSession, verifySecret } from "@/lib/auth";
import { BAD_LOGIN, checkStaffLogin } from "@/lib/login";
import { loginSchema, passwordSchema, type ActionResult } from "./schemas";
import { firstIssue, staffOrError } from "./guard";

export async function adminLogin(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: BAD_LOGIN };
  const r = await checkStaffLogin(parsed.data.email, parsed.data.password);
  if (!r.ok) return r;
  await startAdminSession(r.user.id);
  redirect("/admin");
}

export async function adminLogout(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login");
}

/** Any signed-in user changes their own password. Other sessions of the user are signed out. */
export async function changeOwnPassword(input: unknown): Promise<ActionResult> {
  const { me, err } = await staffOrError();
  if (err) return err;
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, me.id)).limit(1);
  if (!u || !(await verifySecret(parsed.data.current, u.passwordHash))) return { ok: false, error: "Current password is wrong." };
  await db.update(schema.users).set({ passwordHash: await hashSecret(parsed.data.next) }).where(eq(schema.users.id, me.id));
  // Sign out everywhere, then start a fresh session here.
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, me.id));
  await startAdminSession(me.id);
  return { ok: true, msg: "Password changed. Other devices were signed out." };
}

