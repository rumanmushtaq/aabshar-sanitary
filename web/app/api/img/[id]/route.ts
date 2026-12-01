import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** Serves a photo uploaded in admin. Ids are random and photos never change, so browsers and the CDN keep them for a year. */
export async function GET(_req: Request, ctx: RouteContext<"/api/img/[id]">) {
  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db.select({ data: schema.images.data, mime: schema.images.mime }).from(schema.images).where(eq(schema.images.id, id)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: { "Content-Type": row.mime, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
