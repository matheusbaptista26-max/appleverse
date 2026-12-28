// POST /api/orders/card-payment — transparent card checkout: receives
// the Card Payment Brick token (card data is tokenized by Mercado Pago
// in the browser and never reaches this server), validates the order
// and creates the payment at Mercado Pago for the SAVED order total.
// The card token and payer identification are forwarded once and never
// logged or persisted. Anti-duplicate (idempotency key per attempt,
// existing-payment check, database claim) and the rate limit live in
// _lib.ts / here; the webhook remains the source of truth for marking
// the order paid and sending the approved e-mail.

import {
  CARD_PAYMENT_LIMIT_PER_HOUR,
  CardPaymentError,
  RateLimitError,
  canAccessOrder,
  cardPaymentRateLimitBucket,
  consumeRateLimit,
  ensureSchema,
  fail,
  failRateLimited,
  loadOrder,
  optStr,
  parseBody,
  parseCardPaymentInput,
  processCardPayment,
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
    if (row.payment_method !== "cartao") {
      fail(res, 400, "Este pedido não foi feito para pagamento com cartão.");
      return;
    }

    /* Brick payload validation (amount always from the saved order). */
    const input = parseCardPaymentInput(body);

    /* Rate limit per order code (same pattern as link regeneration),
       after authentication so strangers cannot burn a customer's cap. */
    await consumeRateLimit(
      cardPaymentRateLimitBucket(code),
      CARD_PAYMENT_LIMIT_PER_HOUR,
    );

    const result = await processCardPayment(code, input);
    const fresh = await loadOrder(code);
    res.status(200).json({
      ...result,
      order: fresh ? toOrder(fresh) : null,
    });
  } catch (e) {
    if (e instanceof RateLimitError) {
      failRateLimited(res, e);
      return;
    }
    if (e instanceof CardPaymentError) {
      fail(res, e.httpStatus, e.message);
      return;
    }
    fail(
      res,
      400,
      e instanceof Error
        ? e.message
        : "Não foi possível processar o cartão. Tente novamente.",
    );
  }
}
