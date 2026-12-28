// POST /api/orders — validates the cart against the server catalog, saves
// the order in Postgres and prepares its Mercado Pago payment: a direct
// Pix charge, transparent-card readiness (the Brick on the confirmation
// page, no preference/init_point) or a plain Checkout Pro preference,
// per the paymentMethod chosen at checkout (coupon: 10% OFF on Pix, 5%
// OFF on credit card, no discount on boleto/others; a missing/invalid
// method is treated as "outros", never discounted by default).

import { randomUUID } from "node:crypto";
import { consolidateQtyLines, qtyLimitError } from "../_catalog.js";
import {
  GLOBAL_ORDER_RATE_LIMIT_BUCKET,
  ORDER_EMAIL_LIMIT_PER_HOUR,
  ORDER_GLOBAL_LIMIT_PER_HOUR,
  ORDER_IP_LIMIT_PER_HOUR,
  RateLimitError,
  buildOrderTotals,
  clientIp,
  consumeRateLimit,
  emailRateLimitBucket,
  ensureSchema,
  fail,
  failRateLimited,
  generateCheckoutLink,
  notifyOrderCreated,
  getSql,
  ipRateLimitBucket,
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
    /* Rate limit (2026-12-25 audit): every attempt counts against the
       caller's IP, valid or not. No identifiable IP = no IP bucket
       (the per-e-mail and global caps below still apply). */
    const ip = clientIp(req);
    if (ip) {
      await consumeRateLimit(
        ipRateLimitBucket(ip),
        ORDER_IP_LIMIT_PER_HOUR,
      );
    }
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
    /* Raw value on purpose: buildOrderTotals normalizes it, and
       anything that is not exactly "pix"/"cartao" becomes "outros"
       (no coupon discount). */
    const paymentMethod = body.paymentMethod;

    /* Quantity caps (audit 2026-12-26, M3): consolidate duplicate
       lines, then cap at 3 units per product and 5 units per order.
       Rejected here — before saving, payment link or e-mail — with a
       friendly message pointing bigger orders to WhatsApp. Freight
       and free PAC are unchanged for orders within the caps. */
    const consolidatedItems = consolidateQtyLines(items);
    const qtyError = qtyLimitError(consolidatedItems);
    if (qtyError) throw new Error(qtyError);

    const totals = buildOrderTotals(
      consolidatedItems,
      coupon,
      shippingOptionId,
      customer.cep,
      paymentMethod,
    );

    /* Only a fully validated order reaches here, so these caps count
       real creations: per e-mail first, then the global ceiling that
       protects the Resend quota. Checked BEFORE saving the order,
       generating the payment link or sending any e-mail. */
    await consumeRateLimit(
      emailRateLimitBucket(customer.email),
      ORDER_EMAIL_LIMIT_PER_HOUR,
    );
    await consumeRateLimit(
      GLOBAL_ORDER_RATE_LIMIT_BUCKET,
      ORDER_GLOBAL_LIMIT_PER_HOUR,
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
        customer_phone, cep, address, city, status, access_token,
        payment_method
      ) VALUES (
        ${code}, ${JSON.stringify(totals.items)}, ${totals.subtotalCents},
        ${totals.discountCents}, ${totals.shippingCents}, ${totals.totalCents},
        ${totals.shippingLabel}, ${customer.name}, ${customer.email},
        ${customer.phone}, ${totals.cep}, ${customer.address}, ${customer.city},
        'aguardando_link', ${accessToken}, ${totals.paymentMethod}
      )`;

    const row = await generateCheckoutLink(code);
    /* "Order received" e-mail (once per order, once the payment — Pix
       QR, card form on the confirmation page, or Checkout Pro link —
       exists). Awaited so the serverless
       function does not freeze before Resend answers, but it never
       throws into checkout. */
    await notifyOrderCreated(code);
    res.status(200).json({ order: toOrder(row), accessToken });
  } catch (e) {
    if (e instanceof RateLimitError) {
      /* 429 + Retry-After; the checkout shows the message and keeps
         the bag intact (it only clears on success). */
      failRateLimited(res, e);
      return;
    }
    fail(res, 400, e instanceof Error ? e.message : "Não foi possível criar o pedido.");
  }
}
