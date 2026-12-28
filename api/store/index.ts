// GET /api/store — price overrides (always empty since 2026-12-24,
// audit M4: the catalog is the only price source) plus the Mercado
// Pago PUBLIC key the Card Payment Brick needs in the browser. The
// public key comes from MERCADO_PAGO_PUBLIC_KEY (or
// VITE_MERCADO_PAGO_PUBLIC_KEY) in the Vercel environment — it is not
// a secret and cannot be derived from the access token, which never
// leaves the server. When the variable is absent this returns null
// and the storefront shows card payment as temporarily unavailable
// (no silent fallback to the redirected Checkout Pro), so creating
// the variable enables the Brick without a code change.

import { fail, mercadoPagoPublicKey, type Req, type Res } from "../_lib.js";

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "GET") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  res
    .status(200)
    .json({ priceOverrides: [], mercadoPagoPublicKey: mercadoPagoPublicKey() });
}
