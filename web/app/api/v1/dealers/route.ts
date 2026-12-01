import { handler } from "@/lib/api";
import { deskDealers } from "@/lib/ops/desk";

/** GET -> { ok, dealers } active dealer shops with khata balance and credit left. */
export const GET = handler(async () => ({ ok: true, dealers: await deskDealers() }));
