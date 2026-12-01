import { z } from "zod";
import { checkStaffLogin } from "@/lib/login";
import { body, json, startApiSession } from "@/lib/api";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
  device: z.string().trim().max(80).optional(),
});

/** POST { email, password, device? } -> { ok, token, expiresAt, user }. Same lockout as the admin login. */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) return json({ ok: false, error: "Send email and password." }, 400);
  const r = await checkStaffLogin(parsed.data.email, parsed.data.password);
  if (!r.ok) return json(r, 401);
  const s = await startApiSession(r.user.id, parsed.data.device ?? null);
  return json({ ok: true, ...s, user: { id: r.user.id, name: r.user.name, email: r.user.email, role: r.user.role } });
}
