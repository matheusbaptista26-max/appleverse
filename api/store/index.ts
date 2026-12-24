// GET /api/store — price overrides. Since 2026-12-24 (audit M4) the
// catalog is the only price source and the old price_overrides
// adjustment is disabled, so this always returns an empty list: the
// storefront, the static /produto/<id> pages and the Merchant Center
// feed can never show different prices. Changing a price means editing
// the catalog (src/catalog.ts + api/_catalog.ts), regenerating the
// static pages/feed and republishing.

import { fail, type Req, type Res } from "../_lib.js";

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "GET") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  res.status(200).json({ priceOverrides: [] });
}
