import { endApiSession, json } from "@/lib/api";

/** POST with the bearer token: ends that token. */
export async function POST(req: Request) {
  await endApiSession(req);
  return json({ ok: true });
}
