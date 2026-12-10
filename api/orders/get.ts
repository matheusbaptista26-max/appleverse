// POST /api/orders/get — one order, only for whoever holds its access token.

import {
  canAccessOrder,
  fail,
  loadOrder,
  optStr,
  parseBody,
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
    const body = parseBody(req);
    const code = str(body.code, 1, 40, "Pedido");
    const token = optStr(body.token, 80);
    const row = await loadOrder(code);
    res
      .status(200)
      .json({ order: row && canAccessOrder(row, token) ? toOrder(row) : null });
  } catch (e) {
    fail(res, 400, e instanceof Error ? e.message : "Pedido não encontrado.");
  }
}
