// POST /api/orders/list — the orders whose access tokens the caller presents
// (the customer's own orders, kept in their browser).

import {
  canAccessOrder,
  fail,
  loadOrder,
  parseBody,
  toOrder,
  type Order,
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
    const limit =
      typeof body.limit === "number" &&
      Number.isInteger(body.limit) &&
      body.limit > 0 &&
      body.limit <= 50
        ? body.limit
        : 20;
    const rawCreds = Array.isArray(body.credentials)
      ? body.credentials.slice(0, 50)
      : [];
    const orders: Order[] = [];
    for (const raw of rawCreds.slice(0, limit)) {
      const cred = (raw ?? {}) as Record<string, unknown>;
      if (typeof cred.code !== "string" || typeof cred.token !== "string") {
        continue;
      }
      const row = await loadOrder(cred.code.slice(0, 40));
      if (row && canAccessOrder(row, cred.token.slice(0, 80))) {
        orders.push(toOrder(row));
      }
    }
    orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.status(200).json({ orders });
  } catch (e) {
    fail(res, 400, e instanceof Error ? e.message : "Não foi possível listar os pedidos.");
  }
}
