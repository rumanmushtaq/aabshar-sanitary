import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { getAdmin } from "./auth";
import { TAG } from "./store";
import type { Staff } from "./ops/common";

// JSON API for the mobile app: /api/v1/*. Auth is "Authorization: Bearer <token>" from POST /api/v1/auth/login
// (an admin browser session cookie works too). Every response is JSON; failures are { ok: false, error }.
// See docs/API.md.

const API_DAYS = 90;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Starts an API session for a staff user and returns its token (shown once; only its hash is stored). */
export async function startApiSession(userId: number, device: string | null) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + API_DAYS * 86400_000);
  await db.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt, kind: "api", device });
  return { token, expiresAt: expiresAt.toISOString() };
}

const bearer = (req: Request) => req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

export async function endApiSession(req: Request) {
  const t = bearer(req);
  if (t) await db.delete(schema.sessions).where(and(eq(schema.sessions.id, sha256(t)), eq(schema.sessions.kind, "api")));
}

/** Staff user behind the request: bearer token first, then the admin cookie. */
export async function apiStaff(req: Request): Promise<Staff | null> {
  const t = bearer(req);
  if (!t) return getAdmin();
  const [row] = await db
    .select({ id: schema.users.id, name: schema.users.name, role: schema.users.role })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(
      eq(schema.sessions.id, sha256(t)),
      eq(schema.sessions.kind, "api"),
      gt(schema.sessions.expiresAt, sql`now()`),
      eq(schema.users.active, true),
    ))
    .limit(1);
  return row ?? null;
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Request body as JSON, or null. */
export const body = (req: Request) => req.json().catch(() => null) as Promise<unknown>;

type Ctx = { me: Staff; req: NextRequest; params: Record<string, string> };

/**
 * Wraps a route handler: signs the caller in (401 / 403), runs it, and sends JSON.
 * A result with ok:false is sent as 400 (404 when it says "not found"). A result with catalog:true
 * refreshes the shop's cached products (stock or prices changed).
 */
export function handler(fn: (c: Ctx) => Promise<unknown>, opts: { role?: "admin" } = {}) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    const me = await apiStaff(req);
    if (!me) return json({ ok: false, error: "Sign in first." }, 401);
    if (opts.role === "admin" && me.role !== "admin") return json({ ok: false, error: "Only an admin can do this." }, 403);
    try {
      const out = await fn({ me, req, params: (await ctx.params) ?? {} });
      const r = out as { ok?: boolean; error?: string; catalog?: boolean } | null;
      if (r && r.ok === false) return json(r, /not found/i.test(r.error ?? "") ? 404 : 400);
      if (r?.catalog) revalidateTag(TAG.catalog, { expire: 0 });
      return json(out);
    } catch (e) {
      console.error("[api]", req.method, req.nextUrl.pathname, e);
      return json({ ok: false, error: "Server error. Try again." }, 500);
    }
  };
}

/** Positive integer route id, or null. */
export const idOf = (s: string | undefined) => (s && /^\d{1,9}$/.test(s) && Number(s) > 0 ? Number(s) : null);
