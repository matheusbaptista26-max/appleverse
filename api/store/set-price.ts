// POST /api/store/set-price — sets or clears the owner's price for a model.
// Protected by the store admin key: the caller must send the same value as
// the LOJA_ADMIN_KEY environment variable. Without that variable configured,
// price editing stays disabled (the catalog price rules).

import { timingSafeEqual } from "node:crypto";
import { productById } from "../_catalog.js";
import { ensureSchema, fail, getSql, parseBody, str, type Req, type Res } from "../_lib.js";

function keyMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "POST") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  try {
    const adminKey = process.env.LOJA_ADMIN_KEY;
    if (!adminKey) {
      fail(
        res,
        403,
        "Edição de preços desativada: defina LOJA_ADMIN_KEY nas variáveis de ambiente da Vercel.",
      );
      return;
    }
    const body = parseBody(req);
    const given = typeof body.adminKey === "string" ? body.adminKey : "";
    if (!keyMatches(given, adminKey)) {
      fail(res, 403, "Chave de administrador incorreta.");
      return;
    }
    const productId = str(body.productId, 1, 60, "Produto");
    if (!productById(productId)) {
      fail(res, 400, "Produto não encontrado no catálogo.");
      return;
    }
    const priceCents = body.priceCents;
    if (
      priceCents !== null &&
      (typeof priceCents !== "number" ||
        !Number.isInteger(priceCents) ||
        priceCents < 100 ||
        priceCents > 10_000_000)
    ) {
      fail(res, 400, "Preço inválido.");
      return;
    }
    await ensureSchema();
    const sql = getSql();
    if (priceCents === null) {
      await sql`DELETE FROM price_overrides WHERE product_id = ${productId}`;
    } else {
      await sql`
        INSERT INTO price_overrides (product_id, price_cents, updated_at)
        VALUES (${productId}, ${priceCents}, now())
        ON CONFLICT (product_id)
        DO UPDATE SET price_cents = EXCLUDED.price_cents, updated_at = now()`;
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    fail(res, 400, e instanceof Error ? e.message : "Não foi possível salvar o preço.");
  }
}
