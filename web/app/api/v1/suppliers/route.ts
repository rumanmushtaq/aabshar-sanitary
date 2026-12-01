import { body, handler } from "@/lib/api";
import { listSuppliers, saveSupplier } from "@/lib/ops/purchases";

/** GET -> { ok, suppliers } with what we owe each. */
export const GET = handler(async () => ({ ok: true, suppliers: await listSuppliers() }));

/** POST { id: 0 to add, name, phone, city, note, active } -> { ok, id } */
export const POST = handler(async ({ req }) => saveSupplier(await body(req)));
