// POST /api/store/set-price — DISABLED since 2026-12-24 (audits M3+M4).
//
// Prices change only through the catalog (src/catalog.ts +
// api/_catalog.ts) with republication of the static pages and the feed,
// so this endpoint never writes a price again and no admin key is
// accepted, stored or needed anywhere. It stays mounted only to answer
// old clients clearly, behind a best-effort per-IP attempt limit
// (in-memory per serverless instance) so it cannot be hammered.

import { fail, type Req, type Res } from "../_lib.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, number[]>();

function clientIp(req: Req): string {
  const forwarded = req.headers?.["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (first ?? "").split(",")[0]?.trim() || "unknown";
}

/** True when this IP exceeded MAX_ATTEMPTS inside the window. */
function rateLimited(req: Req): boolean {
  const now = Date.now();
  const ip = clientIp(req);
  const recent = (attempts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(ip, recent);
  return recent.length > MAX_ATTEMPTS;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== "POST") {
    fail(res, 405, "Método não permitido.");
    return;
  }
  if (rateLimited(req)) {
    fail(res, 429, "Muitas tentativas. Aguarde alguns minutos.");
    return;
  }
  fail(
    res,
    410,
    "Ajuste de preço pela loja desativado: o preço vem só do catálogo, com republicação das páginas e do feed.",
  );
}
