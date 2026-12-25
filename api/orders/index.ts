// POST /api/orders — validates the cart against the server catalog, saves
// the order in Postgres and creates the Mercado Pago Checkout Pro link.

import { randomUUID } from "node:crypto";
import {
  buildOrderTotals,
  ensureSchema,
  fail,
  generateCheckoutLink,
  notifyOrderCreated,
  getSql,
  optStr,
  parseBody,
  str,
  toOrder,
  type CheckoutItemInput,
  type CustomerInput,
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

    const rawItems = body.items;
    if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 20) {
      throw new Error("Sacola inválida.");
    }
    const items: CheckoutItemInput[] = rawItems.map((raw) => {
      const it = (raw ?? {}) as Record<string, unknown>;
      const qty = it.qty;
      if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > 9) {
        throw new Error("Quantidade inválida.");
      }
      return {
        productId: str(it.productId, 1, 60, "Produto"),
        color: str(it.color, 1, 60, "Cor"),
        storage: str(it.storage, 1, 30, "Armazenamento"),
        qty,
      };
    });

    const shippingOptionId = str(body.shippingOptionId, 1, 20, "Entrega");
    if (!["pac", "sedex", "expresso", "retirada"].includes(shippingOptionId)) {
      throw new Error("Opção de entrega inválida.");
    }
    const isPickup = shippingOptionId === "retirada";
    const rawCustomer = (body.customer ?? {}) as Record<string, unknown>;
    /* Pickup needs only contact/identification data; a delivery address
       is required and validated only for PAC/SEDEX/Expresso. */
    const customer: CustomerInput = {
      name: str(rawCustomer.name, 2, 120, "Nome"),
      email: str(rawCustomer.email, 3, 160, "E-mail"),
      phone: str(rawCustomer.phone, 8, 30, "Telefone"),
      cep: isPickup ? "" : str(rawCustomer.cep, 8, 10, "CEP"),
      address: isPickup
        ? "Retirada em Campinas — agendar pelo WhatsApp após o pagamento aprovado"
        : str(rawCustomer.address, 5, 240, "Endereço"),
      city: isPickup ? "Campinas/SP" : str(rawCustomer.city, 2, 120, "Cidade"),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
      throw new Error("E-mail inválido.");
    }
    const coupon = optStr(body.coupon, 30);

    const totals = buildOrderTotals(
      items,
      coupon,
      shippingOptionId,
      customer.cep,
    );

    const code = `AV-${Date.now().toString(36).toUpperCase()}${Math.floor(
      Math.random() * 1296,
    )
      .toString(36)
      .toUpperCase()
      .padStart(2, "0")}`;
    const accessToken = randomUUID();
    const sql = getSql();
    await sql`
      INSERT INTO orders (
        code, items_json, subtotal_cents, discount_cents, shipping_cents,
        total_cents, shipping_label, customer_name, customer_email,
        customer_phone, cep, address, city, status, access_token
      ) VALUES (
        ${code}, ${JSON.stringify(totals.items)}, ${totals.subtotalCents},
        ${totals.discountCents}, ${totals.shippingCents}, ${totals.totalCents},
        ${totals.shippingLabel}, ${customer.name}, ${customer.email},
        ${customer.phone}, ${totals.cep}, ${customer.address}, ${customer.city},
        'aguardando_link', ${accessToken}
      )`;

    const row = await generateCheckoutLink(code);
    /* "Order received" e-mail (once per order, only with a payment
       link). Awaited so the serverless function does not freeze before
       Resend answers, but it never throws into checkout. */
    await notifyOrderCreated(code);
    res.status(200).json({ order: toOrder(row), accessToken });
  } catch (e) {
    fail(res, 400, e instanceof Error ? e.message : "Não foi possível criar o pedido.");
  }
}
