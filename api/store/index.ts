// GET /api/store — the owner's price overrides that replace catalog prices.

import { ensureSchema, fail, getSql, type Req, type Res } from "../_lib.js";

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "GET") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  try {
    await ensureSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT product_id, price_cents FROM price_overrides`) as {
      product_id: string;
      price_cents: number;
    }[];
    res.status(200).json({
      priceOverrides: rows.map((r) => ({
        productId: r.product_id,
        priceCents: r.price_cents,
      })),
    });
  } catch (e) {
    fail(res, 500, e instanceof Error ? e.message : "Não foi possível carregar os preços.");
  }
}
