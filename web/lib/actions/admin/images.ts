"use server";

import { randomBytes } from "node:crypto";
import sharp, { type OutputInfo } from "sharp";
import { db, schema } from "@/lib/db";
import { staffOrError } from "./guard";

const MAX_BYTES = 6 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/**
 * Stores a product photo uploaded in admin and returns its URL (/api/img/<id>).
 * The browser already shrinks photos before sending; here they are turned upright,
 * capped at 1600px and saved as WebP, so the database holds small files.
 */
export async function uploadImage(form: FormData): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const { err } = await staffOrError();
  if (err) return { ok: false, error: err.ok ? "" : err.error };
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Choose a photo." };
  if (!TYPES.includes(file.type)) return { ok: false, error: "Use a JPG, PNG or WebP photo." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Photo is too large (6 MB at most)." };

  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    return { ok: false, error: "That file could not be read as a photo." };
  }
  const id = randomBytes(12).toString("base64url");
  await db.insert(schema.images).values({ id, data: out.data, mime: "image/webp", width: out.info.width, height: out.info.height, bytes: out.data.length });
  return { ok: true, url: `/api/img/${id}` };
}
