// POST /api/orders/retry — regenerates the Mercado Pago payment for an
// order that does not have a payable one yet (owner of the order =
// holder of its token): a fresh Pix QR when the old one expired, or a
// new Checkout Pro link for boleto/others and legacy orders. Card
// orders pay transparently on the confirmation page, so a ready card
// order is returned untouched. Paid orders and still-payable payments
// are also returned untouched.

import {
  RETRY_LIMIT_PER_HOUR,
  RateLimitError,
  canAccessOrder,
  consumeRateLimit,
  ensureSchema,
  fail,
  failRateLimited,
  generateCheckoutLink,
  getSql,
  isPixChargePayable,
  loadOrder,
  notifyOrderCreated,
  optStr,
  parseBody,
  retryRateLimitBucket,
  str,
  toOrder,
  type Req,
  type Res,
} from "../_lib.js";

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "POST") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  try {
    await ensureSchema();
    const body = parseBody(req);
    const code = str(body.code, 1, 40, "Pedido");
    const token = optStr(body.token, 80);
    const row = await loadOrder(code);
    if (!row || !canAccessOrder(row, token)) {
      fail(res, 404, "Pedido não encontrado.");
      return;
    }
    if (
      row.paid_at ||
      (row.status === "link_pronto" &&
        (row.init_point ||
          isPixChargePayable(row) ||
          row.payment_method === "cartao"))
    ) {
      res.status(200).json({ order: toOrder(row) });
      return;
    }
    /* Rate limit (2026-12-25 audit): cap link regenerations per order
       code (the token check above already passed) before regenerating
       the link or re-sending the order e-mail. */
    await consumeRateLimit(
      retryRateLimitBucket(code),
      RETRY_LIMIT_PER_HOUR,
    );
    const sql = getSql();
    await sql`
      UPDATE orders
      SET status = 'aguardando_link', error = NULL, updated_at = now()
      WHERE code = ${code}`;
    const fresh = await generateCheckoutLink(code);
    await notifyOrderCreated(code);
    res.status(200).json({ order: toOrder(fresh) });
  } catch (e) {
    if (e instanceof RateLimitError) {
      failRateLimited(res, e);
      return;
    }
    fail(res, 400, e instanceof Error ? e.message : "Não foi possível tentar de novo.");
  }
}
