// POST /api/orders/webhook — Mercado Pago payment notifications
// (notification_url set on the Pix/card payments and on the Checkout
// Pro preference). It is the source of truth for marking an order
// paid and sending the approved e-mail.
//
// The notification body is NEVER trusted: it only carries a payment id,
// which verifyAndNotifyPayment re-checks against the Mercado Pago API
// (approved + external_reference + BRL amount) before recording the
// payment and sending the "payment approved" e-mail exactly once.
// Anything that is not a verifiable payment notification is answered
// 200 so Mercado Pago does not retry it forever.

import {
  fail,
  parseBody,
  verifyAndNotifyPayment,
  type Req,
  type Res,
} from "../_lib.js";

function firstString(v: unknown): string | undefined {
  if (typeof v === "string" && v) return v;
  if (Array.isArray(v) && typeof v[0] === "string" && v[0]) return v[0];
  if (typeof v === "number") return String(v);
  return undefined;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "POST") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  try {
    const body = parseBody(req);
    const query = req.query ?? {};
    const topic =
      firstString(body.type) ??
      firstString(body.topic) ??
      firstString(query.type) ??
      firstString(query.topic);
    const data = (body.data ?? {}) as Record<string, unknown>;
    const paymentId =
      firstString(data.id) ??
      firstString(query["data.id"]) ??
      firstString(query.id);

    if (topic !== "payment" || !paymentId || !/^\d{1,30}$/.test(paymentId)) {
      res.status(200).json({ ok: true, ignored: true });
      return;
    }

    const status = await verifyAndNotifyPayment(null, paymentId);
    res.status(200).json({ ok: true, status });
  } catch (e) {
    console.error(
      "Webhook do Mercado Pago falhou:",
      e instanceof Error ? e.message : "erro desconhecido",
    );
    /* 500 makes Mercado Pago retry the notification later. */
    fail(res, 500, "Falha ao processar a notificação.");
  }
}
