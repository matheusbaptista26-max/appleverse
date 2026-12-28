// POST /api/orders/get — one order, only for whoever holds its access token.
// When the Mercado Pago return carries a payment id, it is verified
// server-side here too (fallback if the webhook never arrives), which
// records the payment and sends the paid e-mail exactly once. A pending
// Pix order with a payment id is likewise re-checked against Mercado
// Pago on every read, so the confirmation page flips to paid by polling
// even if the webhook never arrives. The same re-check applies to a
// transparent-card payment still pending/in analysis/3DS challenge.

import {
  canAccessOrder,
  fail,
  loadOrder,
  optStr,
  parseBody,
  str,
  toOrder,
  verifyAndNotifyPayment,
  type Req,
  type Res,
} from "../_lib.js";

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "POST") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  try {
    const body = parseBody(req);
    const code = str(body.code, 1, 40, "Pedido");
    const token = optStr(body.token, 80);
    let row = await loadOrder(code);
    const paymentId = optStr(body.paymentId, 30);
    if (row && canAccessOrder(row, token)) {
      /* Verify the return's payment id when present; otherwise, for a
         Pix order still awaiting payment or a card payment still
         pending/in analysis, verify the stored payment so polling
         sees the approval without the webhook. */
      const cardPending =
        row.payment_method === "cartao" &&
        !!row.payment_status &&
        [
          "approved",
          "authorized",
          "pending",
          "in_process",
          "pending_challenge",
        ].includes(row.payment_status);
      const verifyId =
        paymentId ??
        (!row.paid_at &&
        row.payment_id &&
        (row.payment_method === "pix" || cardPending)
          ? row.payment_id
          : undefined);
      if (verifyId) {
        try {
          await verifyAndNotifyPayment(code, verifyId);
          /* Reload: verification may have just marked the order paid. */
          row = (await loadOrder(code)) ?? row;
        } catch {
          /* verification must never break the confirmation page */
        }
      }
    }
    res
      .status(200)
      .json({ order: row && canAccessOrder(row, token) ? toOrder(row) : null });
  } catch (e) {
    fail(res, 400, e instanceof Error ? e.message : "Pedido não encontrado.");
  }
}
