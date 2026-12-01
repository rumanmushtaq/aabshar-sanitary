import { handler } from "@/lib/api";

/** GET -> the signed-in staff user. */
export const GET = handler(async ({ me }) => ({ ok: true, user: me }));
