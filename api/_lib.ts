// Shared server helpers for the Vercel functions: Postgres access (Neon),
// order (de)serialization, access control and the Mercado Pago payment
// calls. The coupon depends on the payment method chosen BEFORE the
// payment is created (2026-12-28): APPLEVERSE10 is 10% OFF on Pix and
// 5% OFF on credit card, with no discount on boleto/balance/others.
// Each path locks the discount into how the payment is built: Pix is a
// direct /v1/payments Pix charge (Checkout Pro cannot exclude the
// account balance, which would leak the 10%), card is the transparent
// checkout (Card Payment Brick on our own page, tokenized in the
// browser; the server creates the /v1/payments charge from the card
// token — card data never touches this server), and boleto/others is a
// plain Checkout Pro preference at full price. Legacy card orders that
// already carry a Checkout Pro init_point keep paying through that
// link. The Access Token is read ONLY from the
// MERCADO_PAGO_ACCESS_TOKEN environment variable (set in the Vercel
// dashboard) — it never ships in code. The browser Brick needs the
// PUBLIC key, read from MERCADO_PAGO_PUBLIC_KEY (or
// VITE_MERCADO_PAGO_PUBLIC_KEY) and exposed via GET /api/store; it is
// not derivable from the access token and is not a secret.

import { createHash, randomUUID } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { COUPON_CODE, PICKUP_OPTION, PICKUP_SHIPPING_LABEL, calcShipping, consolidateQtyLines, couponRateFor, estimatedDeliveryDate, normalizePaymentMethod, productById, qtyLimitError, shippingCharge, type PaymentMethod } from "./_catalog.js";
import { sendOrderCreatedEmail, sendOrderPaidEmail, type EmailOrder } from "./_email.js";

export interface OrderItem {
  productId: string;
  name: string;
  color: string;
  storage: string;
  qty: number;
  unitCents: number;
}

export type OrderStatus = "aguardando_link" | "link_pronto" | "falhou";

export interface OrderRow {
  code: string;
  items_json: string;
  subtotal_cents: number;
  discount_cents: number;
  shipping_cents: number;
  total_cents: number;
  shipping_label: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  cep: string;
  address: string;
  city: string;
  status: OrderStatus;
  access_token: string | null;
  preference_id: string | null;
  init_point: string | null;
  error: string | null;
  created_at: string;
  email_created_sent_at: string | null;
  email_paid_sent_at: string | null;
  payment_id: string | null;
  payment_status: string | null;
  paid_at: string | null;
  /* Payment method chosen at checkout ("pix" | "cartao" | "outros");
     null on orders created before 2026-12-28. The pix_* fields hold
     the direct Pix charge shown on the confirmation page. */
  payment_method: string | null;
  /* Transparent-card attempt claim (anti-duplicate): set while a card
     payment creation is in flight, cleared when it finishes. */
  card_payment_claim_at: string | null;
  pix_qr_code: string | null;
  pix_qr_code_base64: string | null;
  pix_ticket_url: string | null;
  pix_expires_at: string | null;
}

export interface Order {
  code: string;
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  shippingLabel: string;
  customerName: string;
  customerEmail: string;
  deliveryCountry: string;
  estimatedDeliveryDate: string;
  city: string;
  cep: string;
  status: OrderStatus;
  initPoint: string | null;
  error: string | null;
  createdAt: string;
  /** Method chosen at checkout; null on legacy orders. */
  paymentMethod: PaymentMethod | null;
  paymentId: string | null;
  paymentStatus: string | null;
  paidAt: string | null;
  pixQrCode: string | null;
  pixQrCodeBase64: string | null;
  pixTicketUrl: string | null;
  pixExpiresAt: string | null;
}

type Sql = NeonQueryFunction<false, false>;

let sqlSingleton: Sql | null = null;
let schemaReady: Promise<void> | null = null;

export function getSql(): Sql {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "Banco de dados não configurado: defina DATABASE_URL nas variáveis de ambiente da Vercel.",
    );
  }
  if (!sqlSingleton) sqlSingleton = neon(process.env.DATABASE_URL);
  return sqlSingleton;
}

/** Creates the tables on first use (idempotent). */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    const sql = getSql();
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          items_json TEXT NOT NULL,
          subtotal_cents INTEGER NOT NULL,
          discount_cents INTEGER NOT NULL,
          shipping_cents INTEGER NOT NULL,
          total_cents INTEGER NOT NULL,
          shipping_label TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          customer_email TEXT NOT NULL,
          customer_phone TEXT NOT NULL,
          cep TEXT NOT NULL,
          address TEXT NOT NULL,
          city TEXT NOT NULL,
          status TEXT NOT NULL,
          access_token TEXT,
          preference_id TEXT,
          init_point TEXT,
          error TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;
      /* Automatic e-mails (Resend, 2026-12-25): claim timestamps stop
         the created/paid e-mails from going out twice for one order;
         payment_* record the Mercado Pago payment verified server-side
         (webhook or confirmation-page return). Added idempotently so
         existing production rows keep working. */
      await sql`
        ALTER TABLE orders
          ADD COLUMN IF NOT EXISTS email_created_sent_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS email_paid_sent_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS payment_id TEXT,
          ADD COLUMN IF NOT EXISTS payment_status TEXT,
          ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ`;
      /* Coupon by payment method (2026-12-28): the method chosen at
         checkout plus the direct Pix charge data (QR code copy-paste,
         QR image, ticket URL and expiry) shown on the confirmation
         page. Added idempotently; legacy orders keep NULLs and keep
         working through the plain/card preference retry paths. */
      await sql`
        ALTER TABLE orders
          ADD COLUMN IF NOT EXISTS payment_method TEXT,
          ADD COLUMN IF NOT EXISTS pix_qr_code TEXT,
          ADD COLUMN IF NOT EXISTS pix_qr_code_base64 TEXT,
          ADD COLUMN IF NOT EXISTS pix_ticket_url TEXT,
          ADD COLUMN IF NOT EXISTS pix_expires_at TIMESTAMPTZ`;
      /* Transparent card checkout (2026-12-28): claim timestamp so two
         concurrent card submissions for one order cannot both create a
         Mercado Pago payment. Added idempotently. */
      await sql`
        ALTER TABLE orders
          ADD COLUMN IF NOT EXISTS card_payment_claim_at TIMESTAMPTZ`;
      /* price_overrides is legacy and disabled (2026-12-24, audit M4):
         the catalog is the only price source, so the table is no longer
         created or read. If it exists from before, its rows are ignored. */
      /* Rate-limit counters (2026-12-25 audit): POST /api/orders sends a
         Resend e-mail to whatever address is typed, so order creation
         and link regeneration are capped per hour (see consumeRateLimit
         below). Buckets hold only sha256 hashes of IP/e-mail/order code
         — never the raw values. Old windows are pruned here on cold
         start and opportunistically on the first hit of a new window. */
      await sql`
        CREATE TABLE IF NOT EXISTS rate_limit_counters (
          bucket TEXT NOT NULL,
          window_start TIMESTAMPTZ NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (bucket, window_start)
        )`;
      await sql`
        DELETE FROM rate_limit_counters
        WHERE window_start < now() - interval '48 hours'`;
    })();
  }
  return schemaReady;
}

export function toOrder(row: OrderRow): Order {
  let items: OrderItem[] = [];
  try {
    const parsed: unknown = JSON.parse(row.items_json);
    if (Array.isArray(parsed)) items = parsed as OrderItem[];
  } catch {
    items = [];
  }
  return {
    code: row.code,
    items,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    shippingLabel: row.shipping_label,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    deliveryCountry: "BR",
    estimatedDeliveryDate: estimatedDeliveryDate(
      new Date(row.created_at),
      row.shipping_label,
    ),
    city: row.city,
    cep: row.cep,
    status: row.status,
    initPoint: row.init_point,
    error: row.error,
    createdAt: new Date(row.created_at).toISOString(),
    paymentMethod:
      row.payment_method === "pix" ||
      row.payment_method === "cartao" ||
      row.payment_method === "outros"
        ? row.payment_method
        : null,
    paymentId: row.payment_id,
    paymentStatus: row.payment_status,
    paidAt: row.paid_at ? new Date(row.paid_at).toISOString() : null,
    pixQrCode: row.pix_qr_code,
    pixQrCodeBase64: row.pix_qr_code_base64,
    pixTicketUrl: row.pix_ticket_url,
    pixExpiresAt: row.pix_expires_at
      ? new Date(row.pix_expires_at).toISOString()
      : null,
  };
}

export async function loadOrder(code: string): Promise<OrderRow | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT * FROM orders WHERE code = ${code} LIMIT 1`) as OrderRow[];
  return rows[0] ?? null;
}

export function canAccessOrder(row: OrderRow, token?: string): boolean {
  return !!token && !!row.access_token && token === row.access_token;
}

export interface CheckoutItemInput {
  productId: string;
  color: string;
  storage: string;
  qty: number;
}

export interface CustomerInput {
  name: string;
  email: string;
  phone: string;
  cep: string;
  address: string;
  city: string;
}

/** Validates the cart against the catalog and computes the totals. */
export function buildOrderTotals(
  items: CheckoutItemInput[],
  coupon: string | undefined,
  shippingOptionId: string,
  customerCep: string,
  paymentMethodInput?: unknown,
): {
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  shippingLabel: string;
  cep: string;
  paymentMethod: PaymentMethod;
} {
  /* Quantity caps (audit 2026-12-26, M3): duplicate lines are
     consolidated and the order is capped at 3 units per product /
     5 units total, so a paid order can never exceed what the store
     can actually buy and ship. Larger orders go to WhatsApp. */
  const consolidated = consolidateQtyLines(items);
  const qtyError = qtyLimitError(consolidated);
  if (qtyError) throw new Error(qtyError);
  const built: OrderItem[] = [];
  for (const item of consolidated) {
    const product = productById(item.productId);
    if (!product) throw new Error("Produto não encontrado no catálogo.");
    if (!product.colors.some((c) => c.name === item.color)) {
      throw new Error(`Cor indisponível para ${product.name}.`);
    }
    const tier = product.storage.find(([label]) => label === item.storage);
    if (!tier) {
      throw new Error(`Armazenamento indisponível para ${product.name}.`);
    }
    /* Catalog price only — price_overrides is disabled. */
    const baseCents = Math.round(product.price * 100);
    if (baseCents <= 0) {
      throw new Error(`Preço ainda não definido para ${product.name}.`);
    }
    built.push({
      productId: product.id,
      name: product.name,
      color: item.color,
      storage: item.storage,
      qty: item.qty,
      unitCents: baseCents + Math.round(tier[1] * 100),
    });
  }

  const subtotalCents = built.reduce((sum, i) => sum + i.unitCents * i.qty, 0);
  /* Coupon by payment method, recalculated here on the server: 10%
     on Pix, 5% on credit card, nothing on boleto/balance/others.
     A missing/invalid method is "outros" — never a discount by
     default. Free PAC below still applies to the discounted
     subtotal, exactly as before. */
  const paymentMethod = normalizePaymentMethod(paymentMethodInput);
  const couponOk = (coupon ?? "").toUpperCase() === COUPON_CODE;
  const discountCents = couponOk
    ? Math.round(subtotalCents * couponRateFor(paymentMethod))
    : 0;

  if (shippingOptionId === "retirada") {
    /* Pickup in Campinas: R$ 0 freight and no delivery address/CEP
       required. Day and time are scheduled over WhatsApp after the
       payment is approved. */
    const shippingCents = Math.round(
      shippingCharge(PICKUP_OPTION, (subtotalCents - discountCents) / 100) *
        100,
    );
    return {
      items: built,
      subtotalCents,
      discountCents,
      shippingCents,
      totalCents: subtotalCents - discountCents + shippingCents,
      shippingLabel: PICKUP_SHIPPING_LABEL,
      cep: "",
      paymentMethod,
    };
  }

  const shipInfo = calcShipping(customerCep);
  if (!shipInfo) throw new Error("CEP inválido: use 8 números.");
  const option = shipInfo.opts.find((o) => o.id === shippingOptionId);
  if (!option) throw new Error("Opção de entrega indisponível para esse CEP.");
  const shippingCents = Math.round(
    shippingCharge(option, (subtotalCents - discountCents) / 100) * 100,
  );
  const totalCents = subtotalCents - discountCents + shippingCents;

  return {
    items: built,
    subtotalCents,
    discountCents,
    shippingCents,
    totalCents,
    shippingLabel: `${option.name} · ${option.days} · ${shipInfo.region}`,
    cep: shipInfo.cep,
    paymentMethod,
  };
}

/**
 * Payment types excluded from a LEGACY discounted order's Checkout Pro
 * preference (orders created before the transparent card checkout, with
 * a coupon discount but no stored method), so the discounted total can
 * only be paid by credit card: Pix (bank_transfer), boleto (ticket),
 * debit, prepaid, Mercado Pago credit line (digital_currency),
 * voucher, crypto and ATM. The account balance (account_money) cannot
 * be excluded in Checkout Pro per Mercado Pago's documentation, so it
 * remains the one possible exception on that legacy path. New card
 * orders never create a preference: they pay in the Card Payment Brick
 * on our page, where balance/credit line are not offered at all.
 */
const CARD_EXCLUDED_PAYMENT_TYPES = [
  "bank_transfer",
  "ticket",
  "debit_card",
  "prepaid_card",
  "digital_currency",
  "voucher_card",
  "crypto_transfer",
  "atm",
] as const;

/**
 * Creates a Mercado Pago Checkout Pro preference directly against the MP API
 * using the production Access Token from the environment. Returns the
 * production init_point (never the sandbox one). Only boleto/others
 * orders and legacy orders without a stored method reach this path
 * (new card orders pay transparently on our page); a legacy order that
 * already carries a coupon discount gets the card-only exclusions
 * above with up to 12 installments, the rest a plain preference.
 */
export async function createPreference(order: {
  code: string;
  totalCents: number;
  items: OrderItem[];
  customerEmail: string;
  paymentMethod: PaymentMethod | null;
  discountCents: number;
}): Promise<{ preferenceId: string; initPoint: string }> {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      "MERCADO_PAGO_ACCESS_TOKEN não configurada nas variáveis de ambiente da Vercel.",
    );
  }
  const summary = order.items
    .map((i) => `${i.qty}x ${i.name} ${i.storage} ${i.color}`)
    .join("; ");
  const siteUrl = (
    process.env.SITE_URL ?? "https://appleverse.com.br"
  ).replace(/\/$/, "");
  /* Legacy orders (no stored method) that already have a discount
     retry through the card-exclusion path, so their discounted total
     cannot be paid by Pix/boleto; legacy orders without a discount and
     explicit boleto/others orders keep the plain preference. Explicit
     card orders never reach here (transparent checkout). */
  const cardOnly =
    order.paymentMethod === null && order.discountCents > 0;
  /* Idempotency key per preference variant: a legacy discounted order
     retrying through the card path must not get its old plain
     preference back from Mercado Pago's idempotency cache. */
  const idempotencyKey = `${order.code}-${cardOnly ? "cartao" : "outros"}`;
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      items: [
        {
          title: `Pedido AppleVerse ${order.code}`,
          description: summary.slice(0, 240),
          quantity: 1,
          unit_price: order.totalCents / 100,
          currency_id: "BRL",
        },
      ],
      payer: { email: order.customerEmail },
      external_reference: order.code,
      back_urls: {
        success: `${siteUrl}/pedido/${order.code}`,
        pending: `${siteUrl}/pedido/${order.code}`,
        failure: `${siteUrl}/pedido/${order.code}`,
      },
      auto_return: "approved",
      /* Server-to-server payment notifications: the webhook verifies the
         payment against the MP API before sending the paid e-mail, so it
         works even when the customer never returns to the site. */
      notification_url: `${siteUrl}/api/orders/webhook`,
      statement_descriptor: "APPLEVERSE",
      ...(cardOnly
        ? {
            payment_methods: {
              excluded_payment_types: CARD_EXCLUDED_PAYMENT_TYPES.map(
                (id) => ({ id }),
              ),
              installments: 12,
            },
          }
        : {}),
    }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : `HTTP ${res.status}`;
    throw new Error(`Mercado Pago recusou a preferência: ${detail}`);
  }
  const pref = data as { id?: string; init_point?: string };
  if (!pref.init_point) {
    throw new Error("Mercado Pago não retornou o link de pagamento.");
  }
  return { preferenceId: pref.id ?? "", initPoint: pref.init_point };
}

/** How long a direct Pix charge stays payable (~24h). */
const PIX_EXPIRATION_MS = 24 * 60 * 60 * 1000;

export interface PixCharge {
  paymentId: string;
  paymentStatus: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
  expiresAt: string;
}

/**
 * Creates a direct Pix payment (POST /v1/payments, payment_method_id
 * "pix") for the order total — never a Checkout Pro preference, where
 * the account balance cannot be excluded and would leak the 10%
 * coupon. A fresh X-Idempotency-Key per attempt means an expired Pix
 * can be regenerated as a brand-new charge on retry.
 */
export async function createPixPayment(order: {
  code: string;
  totalCents: number;
  items: OrderItem[];
  customerName: string;
  customerEmail: string;
}): Promise<PixCharge> {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error(
      "MERCADO_PAGO_ACCESS_TOKEN não configurada nas variáveis de ambiente da Vercel.",
    );
  }
  const summary = order.items
    .map((i) => `${i.qty}x ${i.name} ${i.storage} ${i.color}`)
    .join("; ");
  const siteUrl = (
    process.env.SITE_URL ?? "https://appleverse.com.br"
  ).replace(/\/$/, "");
  const expiresAt = new Date(Date.now() + PIX_EXPIRATION_MS);
  /* Mercado Pago expects date_of_expiration with a numeric offset
     (e.g. 2026-12-29T01:29:00.000-03:00), not a trailing Z. Brazil
     has no DST, so America/Sao_Paulo is always -03:00. */
  const expiresAtMp = new Date(expiresAt.getTime() - 3 * 60 * 60 * 1000)
    .toISOString()
    .replace(/Z$/, "-03:00");
  const nameParts = order.customerName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] ?? "Cliente";
  const lastName = nameParts.slice(1).join(" ") || firstName;
  const res = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": randomUUID(),
    },
    body: JSON.stringify({
      transaction_amount: order.totalCents / 100,
      description: `Pedido AppleVerse ${order.code} — ${summary}`.slice(0, 240),
      payment_method_id: "pix",
      external_reference: order.code,
      notification_url: `${siteUrl}/api/orders/webhook`,
      date_of_expiration: expiresAtMp,
      payer: {
        email: order.customerEmail,
        first_name: firstName,
        last_name: lastName,
      },
    }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "message" in data
        ? String((data as { message: unknown }).message)
        : `HTTP ${res.status}`;
    throw new Error(`Mercado Pago recusou o pagamento Pix: ${detail}`);
  }
  const payment = data as {
    id?: number | string;
    status?: string;
    date_of_expiration?: string;
    point_of_interaction?: {
      transaction_data?: {
        qr_code?: string;
        qr_code_base64?: string;
        ticket_url?: string;
      };
    };
  };
  const tx = payment.point_of_interaction?.transaction_data;
  if (!payment.id || !tx?.qr_code || !tx.qr_code_base64) {
    throw new Error("Mercado Pago não retornou o QR Code do Pix.");
  }
  return {
    paymentId: String(payment.id),
    paymentStatus: payment.status ?? "pending",
    qrCode: tx.qr_code,
    qrCodeBase64: tx.qr_code_base64,
    ticketUrl: tx.ticket_url ?? null,
    expiresAt: payment.date_of_expiration ?? expiresAt.toISOString(),
  };
}

/**
 * True while the stored Pix charge can still be paid: QR present, not
 * past its expiry and not in a final unpaid state. An expired or
 * cancelled Pix must be regenerated, never handed back to the client.
 */
export function isPixChargePayable(row: OrderRow): boolean {
  if (row.payment_method !== "pix" || !row.pix_qr_code) return false;
  if (
    row.payment_status === "cancelled" ||
    row.payment_status === "rejected" ||
    row.payment_status === "expired"
  ) {
    return false;
  }
  if (row.pix_expires_at) {
    const expiry = new Date(row.pix_expires_at).getTime();
    if (!Number.isNaN(expiry) && expiry <= Date.now()) return false;
  }
  return true;
}

/**
 * Builds the payment for a saved order and persists the outcome:
 * direct Pix charge for Pix orders, transparent-card readiness for
 * card orders (no preference, no init_point — the Brick on the
 * confirmation page collects the card), Checkout Pro preference for
 * boleto/others and legacy orders. Already-paid orders, still-payable
 * Pix charges, ready card orders and existing links are returned
 * untouched; an expired Pix is regenerated with a new idempotency key.
 */
export async function generateCheckoutLink(code: string): Promise<OrderRow> {
  const row = await loadOrder(code);
  if (!row) throw new Error("Pedido não encontrado.");
  if (row.paid_at) return row;
  if (row.payment_method === "pix") {
    if (row.status === "link_pronto" && isPixChargePayable(row)) return row;
  } else if (row.payment_method === "cartao") {
    /* Ready to pay in the Brick (new orders), or a legacy card order
       whose Checkout Pro link was already issued: both untouched. */
    if (row.status === "link_pronto") return row;
  } else if (row.status === "link_pronto" && row.init_point) {
    return row;
  }
  const sql = getSql();
  try {
    const items = JSON.parse(row.items_json) as OrderItem[];
    if (row.payment_method === "cartao") {
      /* Transparent checkout: the order is born ready to pay on our
         page. No preference and no init_point are created, so balance
         and credit line are never offered on the 5%-coupon path. */
      await sql`
        UPDATE orders
        SET status = 'link_pronto', preference_id = NULL,
            init_point = NULL, error = NULL, updated_at = now()
        WHERE code = ${code}`;
    } else if (row.payment_method === "pix") {
      const pix = await createPixPayment({
        code: row.code,
        totalCents: row.total_cents,
        items,
        customerName: row.customer_name,
        customerEmail: row.customer_email,
      });
      await sql`
        UPDATE orders
        SET status = 'link_pronto', preference_id = NULL, init_point = NULL,
            payment_id = ${pix.paymentId},
            payment_status = ${pix.paymentStatus},
            pix_qr_code = ${pix.qrCode},
            pix_qr_code_base64 = ${pix.qrCodeBase64},
            pix_ticket_url = ${pix.ticketUrl},
            pix_expires_at = ${pix.expiresAt}::timestamptz,
            error = NULL, updated_at = now()
        WHERE code = ${code}`;
    } else {
      const { preferenceId, initPoint } = await createPreference({
        code: row.code,
        totalCents: row.total_cents,
        items,
        customerEmail: row.customer_email,
        paymentMethod:
          row.payment_method === "cartao" || row.payment_method === "outros"
            ? row.payment_method
            : null,
        discountCents: row.discount_cents,
      });
      await sql`
        UPDATE orders
        SET status = 'link_pronto', preference_id = ${preferenceId},
            init_point = ${initPoint}, error = NULL, updated_at = now()
        WHERE code = ${code}`;
    }
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : "Não foi possível gerar o pagamento no Mercado Pago.";
    await sql`
      UPDATE orders
      SET status = 'falhou', error = ${message.slice(0, 400)},
          updated_at = now()
      WHERE code = ${code}`;
  }
  const fresh = await loadOrder(code);
  if (!fresh) throw new Error("Pedido não encontrado.");
  return fresh;
}

/* ---------- transparent card checkout (Card Payment Brick) ---------- */

/**
 * The Mercado Pago PUBLIC key for the browser Brick. It is not a
 * secret and cannot be derived from the access token: it comes from
 * the developer panel (production credentials) and must be set as
 * MERCADO_PAGO_PUBLIC_KEY in Vercel (VITE_MERCADO_PAGO_PUBLIC_KEY is
 * accepted as a fallback name). Absent/invalid = null, and the
 * storefront shows card payment as temporarily unavailable instead of
 * falling back to the redirected Checkout Pro.
 */
export function mercadoPagoPublicKeyFromEnv(
  env: Record<string, string | undefined>,
): string | null {
  const raw =
    env.MERCADO_PAGO_PUBLIC_KEY ?? env.VITE_MERCADO_PAGO_PUBLIC_KEY ?? "";
  const key = raw.trim();
  if (!key || key.length > 200 || /\s/.test(key)) return null;
  return key;
}

export function mercadoPagoPublicKey(): string | null {
  return mercadoPagoPublicKeyFromEnv(process.env);
}

export interface CardPaymentInput {
  /** Card token created by the Brick in the browser. Never logged or
      stored; forwarded once to Mercado Pago. */
  cardToken: string;
  paymentMethodId: string;
  issuerId?: string;
  installments: number;
  /** Payer identification from the Brick (e.g. CPF). Forwarded to
      Mercado Pago only — never logged or persisted. */
  identification?: { type: string; number: string };
}

export interface CardPaymentResult {
  status: string;
  statusDetail: string | null;
  paymentId: string | null;
  threeDsInfo: { externalResourceUrl: string; creq: string } | null;
}

export class CardPaymentError extends Error {
  readonly httpStatus: number;
  constructor(httpStatus: number, message: string) {
    super(message);
    this.name = "CardPaymentError";
    this.httpStatus = httpStatus;
  }
}

/**
 * Validates the Brick payload from the browser. Anything about the
 * amount is ignored on purpose: the charge uses the saved order total.
 * Throws pt-BR errors the storefront can show as-is.
 */
export function parseCardPaymentInput(
  body: Record<string, unknown>,
): CardPaymentInput {
  const cardToken = str(body.cardToken, 10, 500, "Cartão");
  if (/\s/.test(cardToken)) throw new Error("Cartão inválido.");
  const paymentMethodId = str(body.paymentMethodId, 1, 40, "Cartão");
  if (!/^[a-z0-9_]+$/.test(paymentMethodId)) {
    throw new Error("Cartão inválido.");
  }
  const installments = body.installments;
  if (
    typeof installments !== "number" ||
    !Number.isInteger(installments) ||
    installments < 1 ||
    installments > 12
  ) {
    throw new Error("Escolha o número de parcelas (de 1 a 12).");
  }
  const issuerRaw = body.issuerId;
  const issuerId =
    typeof issuerRaw === "number" && Number.isFinite(issuerRaw)
      ? String(Math.trunc(issuerRaw))
      : optStr(issuerRaw, 20);
  let identification: CardPaymentInput["identification"];
  const rawIdentification = body.identification;
  if (rawIdentification && typeof rawIdentification === "object") {
    const id = rawIdentification as Record<string, unknown>;
    const type = optStr(id.type, 10)?.toUpperCase();
    const number =
      typeof id.number === "string"
        ? id.number.replace(/\D/g, "")
        : typeof id.number === "number"
          ? String(id.number)
          : "";
    if (type && number) {
      if (
        (type === "CPF" && number.length !== 11) ||
        (type === "CNPJ" && number.length !== 14) ||
        number.length > 20
      ) {
        throw new Error("Confira o CPF/CNPJ informado.");
      }
      identification = { type, number };
    }
  }
  return { cardToken, paymentMethodId, issuerId, installments, identification };
}

/**
 * Whether an approved Mercado Pago payment's method matches the path
 * chosen at checkout (the coupon was locked into that path): Pix only
 * by Pix, card only by credit card — balance only for legacy card
 * orders that already carry a Checkout Pro init_point. Legacy orders
 * without a stored method and boleto/others accept any method.
 */
export function paymentMethodMatchesOrder(
  row: Pick<OrderRow, "payment_method" | "init_point">,
  payment: { payment_method_id?: string; payment_type_id?: string },
): boolean {
  if (row.payment_method === "pix") {
    return payment.payment_method_id === "pix";
  }
  if (row.payment_method === "cartao") {
    return (
      payment.payment_type_id === "credit_card" ||
      (payment.payment_type_id === "account_money" && !!row.init_point)
    );
  }
  return true;
}

/** Statuses that must block a new card attempt for the same order. */
const BLOCKING_CARD_STATUSES = new Set([
  "approved",
  "authorized",
  "pending",
  "in_process",
  "pending_challenge",
  "in_mediation",
]);

export function isBlockingCardStatus(status: string | null): boolean {
  return !!status && BLOCKING_CARD_STATUSES.has(status);
}

/**
 * Deterministic idempotency key per attempt: retrying the exact same
 * submission (same order + same card token) returns the same Mercado
 * Pago payment instead of creating a second charge. A new card entry
 * produces a new token and therefore a new key.
 */
export function cardIdempotencyKey(code: string, cardToken: string): string {
  return `appleverse-card-${sha256Hex(`${code}:${cardToken}`)}`;
}

/**
 * Body for POST /v1/payments on the transparent-card path. The amount
 * ALWAYS comes from the saved order total (already with the 5% coupon
 * and freight), never from the browser. 3D Secure is optional so the
 * bank challenge (pending_challenge) can be rendered by the Status
 * Screen Brick when the issuer requires it.
 */
export function buildCardPaymentBody(
  order: {
    code: string;
    totalCents: number;
    items: OrderItem[];
    customerEmail: string;
  },
  input: CardPaymentInput,
): Record<string, unknown> {
  const summary = order.items
    .map((i) => `${i.qty}x ${i.name} ${i.storage} ${i.color}`)
    .join("; ");
  const siteUrl = (
    process.env.SITE_URL ?? "https://appleverse.com.br"
  ).replace(/\/$/, "");
  return {
    transaction_amount: order.totalCents / 100,
    token: input.cardToken,
    description: `Pedido AppleVerse ${order.code} — ${summary}`.slice(0, 240),
    installments: input.installments,
    payment_method_id: input.paymentMethodId,
    ...(input.issuerId ? { issuer_id: input.issuerId } : {}),
    payer: {
      email: order.customerEmail,
      ...(input.identification
        ? { identification: input.identification }
        : {}),
    },
    external_reference: order.code,
    notification_url: `${siteUrl}/api/orders/webhook`,
    statement_descriptor: "APPLEVERSE",
    three_d_secure_mode: "optional",
    capture: true,
    binary_mode: false,
  };
}

/** Extracts the 3DS challenge data, when Mercado Pago returns it. */
export function extractThreeDsInfo(payment: {
  three_ds_info?: { external_resource_url?: string; creq?: string };
}): CardPaymentResult["threeDsInfo"] {
  const info = payment.three_ds_info;
  if (info?.external_resource_url && info.creq) {
    return {
      externalResourceUrl: info.external_resource_url,
      creq: info.creq,
    };
  }
  return null;
}

/**
 * Creates the card payment at Mercado Pago from the Brick token. The
 * card token and the payer identification are forwarded in this one
 * request and never logged or stored. A rejected card is a normal
 * 201 response with status "rejected"; only transport/API errors
 * throw, with a generic pt-BR message (no sensitive detail).
 */
export async function createCardPayment(
  order: {
    code: string;
    totalCents: number;
    items: OrderItem[];
    customerEmail: string;
  },
  input: CardPaymentInput,
): Promise<CardPaymentResult & { paymentTypeId: string | null }> {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) {
    throw new CardPaymentError(
      502,
      "Pagamento com cartão indisponível no momento. Tente novamente ou fale com a gente no WhatsApp (19) 3195-1955.",
    );
  }
  let res: Response;
  try {
    res = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": cardIdempotencyKey(order.code, input.cardToken),
      },
      body: JSON.stringify(buildCardPaymentBody(order, input)),
    });
  } catch {
    throw new CardPaymentError(
      502,
      "Não foi possível falar com o Mercado Pago agora. Confira se o pagamento foi aprovado antes de tentar de novo, ou fale com a gente no WhatsApp (19) 3195-1955.",
    );
  }
  const data: unknown = await res.json().catch(() => null);
  const payment = (data ?? {}) as {
    id?: number | string;
    status?: string;
    status_detail?: string;
    payment_type_id?: string;
    three_ds_info?: { external_resource_url?: string; creq?: string };
  };
  if (!res.ok || !payment.id || !payment.status) {
    throw new CardPaymentError(
      502,
      "O Mercado Pago não conseguiu processar o cartão agora. Confira os dados e tente novamente, ou fale com a gente no WhatsApp (19) 3195-1955.",
    );
  }
  return {
    status: payment.status,
    statusDetail: payment.status_detail ?? null,
    paymentId: String(payment.id),
    threeDsInfo: extractThreeDsInfo(payment),
    paymentTypeId: payment.payment_type_id ?? null,
  };
}

function existingCardResult(row: OrderRow): CardPaymentResult {
  return {
    status: row.paid_at ? "approved" : (row.payment_status ?? "pending"),
    statusDetail: null,
    paymentId: row.payment_id,
    threeDsInfo: null,
  };
}

/**
 * Full transparent-card attempt for an authenticated order (the
 * endpoint checks the access token and the rate limit first):
 * - only card orders without a legacy init_point, not yet paid;
 * - an existing approved/pending/in-analysis/3DS-challenge payment is
 *   re-verified and returned instead of creating another charge;
 * - a database claim stops two concurrent submissions from both
 *   creating payments (a stale claim older than 5 minutes is reused);
 * - the amount always comes from the saved order;
 * - the outcome is recorded on the order and, when approved, marked
 *   paid + e-mailed through the same verification as the webhook
 *   (which remains the source of truth if this call is interrupted).
 * Rejected/cancelled attempts clear the claim, so the customer can
 * immediately try another card.
 */
export async function processCardPayment(
  code: string,
  input: CardPaymentInput,
): Promise<CardPaymentResult> {
  const row = await loadOrder(code);
  if (!row) throw new CardPaymentError(404, "Pedido não encontrado.");
  if (row.payment_method !== "cartao") {
    throw new CardPaymentError(
      400,
      "Este pedido não foi feito para pagamento com cartão.",
    );
  }
  if (row.paid_at) return existingCardResult(row);
  if (row.init_point) {
    throw new CardPaymentError(
      400,
      "Este pedido já tem um link de pagamento gerado. Use o link da página de confirmação.",
    );
  }
  if (row.payment_id && isBlockingCardStatus(row.payment_status)) {
    /* Re-verify before answering: it may have just been approved (and
       then verifyAndNotifyPayment marks it paid and sends the e-mail)
       or finally rejected, which frees a new attempt below. */
    try {
      await verifyAndNotifyPayment(code, row.payment_id);
    } catch {
      /* keep the stored state */
    }
    const fresh = (await loadOrder(code)) ?? row;
    if (fresh.paid_at || isBlockingCardStatus(fresh.payment_status)) {
      return existingCardResult(fresh);
    }
  }

  await ensureSchema();
  const sql = getSql();
  const claimed = (await sql`
    UPDATE orders
    SET card_payment_claim_at = now(), updated_at = now()
    WHERE code = ${code} AND paid_at IS NULL
      AND (card_payment_claim_at IS NULL
           OR card_payment_claim_at < now() - interval '5 minutes')
    RETURNING *`) as OrderRow[];
  const claimedRow = claimed[0];
  if (!claimedRow) {
    const fresh = await loadOrder(code);
    if (
      fresh &&
      (fresh.paid_at ||
        (fresh.payment_id && isBlockingCardStatus(fresh.payment_status)))
    ) {
      return existingCardResult(fresh);
    }
    throw new CardPaymentError(
      409,
      "Já existe um pagamento com cartão em processamento para este pedido. Aguarde alguns instantes e confira a página de confirmação antes de tentar de novo.",
    );
  }

  try {
    const items = JSON.parse(claimedRow.items_json) as OrderItem[];
    const result = await createCardPayment(
      {
        code: claimedRow.code,
        totalCents: claimedRow.total_cents,
        items,
        customerEmail: claimedRow.customer_email,
      },
      input,
    );
    if (result.paymentTypeId && result.paymentTypeId !== "credit_card") {
      /* The Brick only offers credit card; anything else (e.g. debit)
         is recorded but never marks the order paid in verification. */
      console.error(
        `Pagamento ${result.paymentId} do pedido ${code} veio com payment_type_id ${result.paymentTypeId}; verificação não marcará como pago.`,
      );
    }
    await sql`
      UPDATE orders
      SET payment_id = ${result.paymentId},
          payment_status = ${result.status},
          card_payment_claim_at = NULL, updated_at = now()
      WHERE code = ${code}`;
    if (result.paymentId) {
      /* Same verification as the webhook: approved + amount + method
         marks paid and sends the e-mail exactly once. The webhook
         remains the fallback/source of truth. */
      try {
        await verifyAndNotifyPayment(code, result.paymentId);
      } catch {
        /* the webhook/polling verification will settle it */
      }
    }
    return {
      status: result.status,
      statusDetail: result.statusDetail,
      paymentId: result.paymentId,
      threeDsInfo: result.threeDsInfo,
    };
  } catch (e) {
    try {
      await sql`
        UPDATE orders SET card_payment_claim_at = NULL, updated_at = now()
        WHERE code = ${code}`;
    } catch {
      /* a stale claim expires on its own after 5 minutes */
    }
    throw e;
  }
}


/* ---------- automatic e-mails + payment verification ---------- */

function toEmailOrder(row: OrderRow): EmailOrder {
  let items: OrderItem[] = [];
  try {
    const parsed: unknown = JSON.parse(row.items_json);
    if (Array.isArray(parsed)) items = parsed as OrderItem[];
  } catch {
    items = [];
  }
  return {
    code: row.code,
    items,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    shippingCents: row.shipping_cents,
    totalCents: row.total_cents,
    shippingLabel: row.shipping_label,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    accessToken: row.access_token,
    initPoint: row.init_point,
    paymentMethod:
      row.payment_method === "pix" ||
      row.payment_method === "cartao" ||
      row.payment_method === "outros"
        ? row.payment_method
        : null,
    pixExpiresAt: row.pix_expires_at
      ? new Date(row.pix_expires_at).toISOString()
      : null,
  };
}

/**
 * Sends the "order received" e-mail exactly once per order. The claim
 * (UPDATE ... WHERE email_created_sent_at IS NULL) runs before sending,
 * so concurrent calls cannot duplicate it; a failed send releases the
 * claim so a later retry (e.g. link regeneration) can try again.
 * Pix orders qualify through their QR code and transparent-card
 * orders through their method (the Brick lives on the confirmation
 * page the e-mail links to) instead of an init_point. No-ops without
 * RESEND_API_KEY and never throws into checkout.
 */
export async function notifyOrderCreated(code: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  try {
    await ensureSchema();
    const sql = getSql();
    const claimed = (await sql`
      UPDATE orders SET email_created_sent_at = now(), updated_at = now()
      WHERE code = ${code} AND email_created_sent_at IS NULL
        AND status = 'link_pronto'
        AND (init_point IS NOT NULL
             OR payment_method = 'cartao'
             OR (payment_method = 'pix' AND pix_qr_code IS NOT NULL))
      RETURNING *`) as OrderRow[];
    const row = claimed[0];
    if (!row) return;
    const sent = await sendOrderCreatedEmail(toEmailOrder(row));
    if (!sent) {
      await sql`
        UPDATE orders SET email_created_sent_at = NULL, updated_at = now()
        WHERE code = ${code}`;
    }
  } catch (e) {
    console.error(
      "E-mail de pedido criado não enviado:",
      e instanceof Error ? e.message : "erro desconhecido",
    );
  }
}

/**
 * Verifies a Mercado Pago payment server-side (never trusting browser
 * query params): fetches the payment with the production token and only
 * treats the order as paid when MP says approved, the external_reference
 * is this order, the currency is BRL, the amount matches the order
 * total AND the method matches the coupon path chosen at checkout —
 * a discounted Pix order only counts when payment_method_id is "pix",
 * a card order only when payment_type_id is credit_card — plus
 * account_money solely for legacy card orders that already carry a
 * Checkout Pro init_point (the balance that Checkout Pro cannot
 * exclude); transparent-checkout orders never accept balance. A
 * divergent method is logged and never marks the order paid nor sends
 * the paid e-mail. Legacy orders without a stored method keep the old
 * checks only, so payments already issued for them are not broken.
 * On approval, records the payment and sends the paid e-mail exactly
 * once (same claim pattern as notifyOrderCreated).
 * Returns the verified MP status, or null when it cannot be verified.
 */
export async function verifyAndNotifyPayment(
  expectedCode: string | null,
  paymentId: string,
): Promise<string | null> {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token || !/^\d{1,30}$/.test(paymentId)) return null;
  const res = await fetch(
    `https://api.mercadopago.com/v1/payments/${paymentId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return null;
  const payment = (await res.json().catch(() => null)) as {
    status?: string;
    external_reference?: string;
    transaction_amount?: number;
    currency_id?: string;
    payment_method_id?: string;
    payment_type_id?: string;
  } | null;
  if (!payment?.status || !payment.external_reference) return null;
  if (expectedCode && payment.external_reference !== expectedCode) return null;
  const code = payment.external_reference;

  await ensureSchema();
  const sql = getSql();
  const row = await loadOrder(code);
  if (!row) return payment.status;

  if (payment.status !== "approved") {
    await sql`
      UPDATE orders
      SET payment_id = ${paymentId}, payment_status = ${payment.status},
          updated_at = now()
      WHERE code = ${code}`;
    return payment.status;
  }

  const amountOk =
    payment.currency_id === "BRL" &&
    typeof payment.transaction_amount === "number" &&
    Math.abs(payment.transaction_amount * 100 - row.total_cents) < 1;
  if (!amountOk) {
    console.error(
      `Pagamento ${paymentId} aprovado mas valor/moeda não confere com o pedido ${code}; pedido não marcado como pago e e-mail não enviado.`,
    );
    return payment.status;
  }

  /* Method check: the discount was locked into the chosen path, so an
     approved payment through any other method must not count as this
     order paid (e.g. balance/boleto paying a Pix-discounted total). */
  const methodOk = paymentMethodMatchesOrder(row, payment);
  if (!methodOk) {
    console.error(
      `Pagamento ${paymentId} aprovado por meio divergente (${payment.payment_method_id ?? "?"}/${payment.payment_type_id ?? "?"}) para o pedido ${code} (${row.payment_method}); pedido não marcado como pago e e-mail não enviado.`,
    );
    return payment.status;
  }

  await sql`
    UPDATE orders
    SET payment_id = ${paymentId}, payment_status = ${payment.status},
        paid_at = COALESCE(paid_at, now()), updated_at = now()
    WHERE code = ${code}`;

  if (!process.env.RESEND_API_KEY) return payment.status;
  const claimed = (await sql`
    UPDATE orders SET email_paid_sent_at = now(), updated_at = now()
    WHERE code = ${code} AND email_paid_sent_at IS NULL
    RETURNING *`) as OrderRow[];
  const claimedRow = claimed[0];
  if (!claimedRow) return payment.status;
  const sent = await sendOrderPaidEmail(toEmailOrder(claimedRow));
  if (!sent) {
    await sql`
      UPDATE orders SET email_paid_sent_at = NULL, updated_at = now()
      WHERE code = ${code}`;
  }
  return payment.status;
}

/* ---------- rate limit (order creation / link regeneration) ---------- */

/* Hourly fixed-window caps (2026-12-25 audit). Creating an order sends a
   Resend e-mail to the typed address, so without caps anyone could burn
   the free Resend quota (100/day), spam third parties and wreck the
   sending domain's reputation. Limits are generous for a real shopper
   (who creates one order) and only bite on abuse:
   - 10 POST /api/orders attempts/hour per IP (every attempt counts,
     valid or not, so probing is capped too);
   - 3 order creations/hour per e-mail (checked after full validation,
     before saving the order / generating the link / sending e-mail);
   - 30 order creations/hour globally (protects the Resend quota even
     from many IPs/e-mails at once);
   - 10 link regenerations/hour per order code on /api/orders/retry.
   - 10 card payment attempts/hour per order code on
     /api/orders/card-payment.
   Counters live in Neon (shared across serverless instances, unlike an
   in-memory map) and buckets store only sha256 hashes. */
export const ORDER_IP_LIMIT_PER_HOUR = 10;
export const ORDER_EMAIL_LIMIT_PER_HOUR = 3;
export const ORDER_GLOBAL_LIMIT_PER_HOUR = 30;
export const RETRY_LIMIT_PER_HOUR = 10;
export const CARD_PAYMENT_LIMIT_PER_HOUR = 10;

export const RATE_LIMIT_MESSAGE =
  "Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente novamente, ou chame no WhatsApp (19) 3195-1955.";

export class RateLimitError extends Error {
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super(RATE_LIMIT_MESSAGE);
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function ipRateLimitBucket(ip: string): string {
  return `orders:ip:${sha256Hex(ip.trim().toLowerCase())}`;
}

export function emailRateLimitBucket(email: string): string {
  return `orders:email:${sha256Hex(email.trim().toLowerCase())}`;
}

export const GLOBAL_ORDER_RATE_LIMIT_BUCKET = "orders:global";

export function retryRateLimitBucket(code: string): string {
  return `orders:retry:${sha256Hex(code.trim().toUpperCase())}`;
}

export function cardPaymentRateLimitBucket(code: string): string {
  return `orders:card:${sha256Hex(code.trim().toUpperCase())}`;
}

/**
 * Client IP from Vercel's headers: x-real-ip first, else the first entry
 * of x-forwarded-for. Returns null when no plausible IP is present, in
 * which case the caller skips the per-IP bucket (the e-mail and global
 * caps still apply) instead of lumping everyone into one bucket.
 */
export function clientIp(req: Req): string | null {
  const headers = req.headers ?? {};
  const get = (name: string): string | undefined => {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === name) {
        return Array.isArray(value) ? value[0] : value;
      }
    }
    return undefined;
  };
  const candidates = [
    get("x-real-ip"),
    get("x-forwarded-for")?.split(",")[0],
  ];
  for (const candidate of candidates) {
    const ip = candidate?.trim() ?? "";
    if (
      ip.length >= 3 &&
      ip.length <= 45 &&
      /^[0-9a-fA-F:.]+$/.test(ip) &&
      (ip.includes(".") || ip.includes(":"))
    ) {
      return ip;
    }
  }
  return null;
}

/** Fixed clock-hour window (UTC) containing `now`, plus Retry-After. */
export function rateLimitWindow(now: Date): {
  windowStartIso: string;
  retryAfterSeconds: number;
} {
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  const next = start.getTime() + 60 * 60 * 1000;
  return {
    windowStartIso: start.toISOString(),
    retryAfterSeconds: Math.max(1, Math.ceil((next - now.getTime()) / 1000)),
  };
}

/** Atomically increments a bucket counter; returns the new attempt count. */
export type RateLimitIncrement = (
  bucket: string,
  windowStartIso: string,
) => Promise<number>;

async function incrementCounterInDb(
  bucket: string,
  windowStartIso: string,
): Promise<number> {
  await ensureSchema();
  const sql = getSql();
  /* Single atomic upsert: parallel requests cannot slip past the cap
     the way a read-then-write check would allow. */
  const rows = (await sql`
    INSERT INTO rate_limit_counters (bucket, window_start, attempts)
    VALUES (${bucket}, ${windowStartIso}::timestamptz, 1)
    ON CONFLICT (bucket, window_start)
    DO UPDATE SET attempts = rate_limit_counters.attempts + 1
    RETURNING attempts`) as { attempts: number }[];
  const attempts = rows[0]?.attempts ?? 1;
  if (attempts === 1) {
    /* First hit of a new window for this bucket: prune old windows so
       the table stays tiny. Best-effort — never block an order on it. */
    try {
      await sql`
        DELETE FROM rate_limit_counters
        WHERE window_start < ${windowStartIso}::timestamptz - interval '48 hours'`;
    } catch {
      /* ignore: ensureSchema also prunes on cold start */
    }
  }
  return attempts;
}

/**
 * Counts one attempt against `bucket` and throws RateLimitError when it
 * exceeds `limit` attempts in the current clock hour. The increment
 * happens even for the rejected attempt, so the bucket stays blocked
 * until the window rolls over. `increment`/`now` are injectable only so
 * the limit logic can be simulated in tests without touching Neon.
 */
export async function consumeRateLimit(
  bucket: string,
  limit: number,
  opts?: { now?: Date; increment?: RateLimitIncrement },
): Promise<void> {
  const { windowStartIso, retryAfterSeconds } = rateLimitWindow(
    opts?.now ?? new Date(),
  );
  const increment = opts?.increment ?? incrementCounterInDb;
  const attempts = await increment(bucket, windowStartIso);
  if (attempts > limit) throw new RateLimitError(retryAfterSeconds);
}

/** 429 with the friendly pt-BR message and a Retry-After header. */
export function failRateLimited(res: Res, error: RateLimitError): void {
  res.setHeader("Retry-After", String(error.retryAfterSeconds));
  fail(res, 429, error.message);
}

/* ---------- tiny request/response helpers (no framework) ---------- */

export interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

export interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export function parseBody(req: Req): Record<string, unknown> {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (req.body && typeof req.body === "object") {
    return req.body as Record<string, unknown>;
  }
  return {};
}

export function fail(res: Res, status: number, message: string): void {
  res.status(status).json({ error: message });
}

export function str(
  v: unknown,
  min: number,
  max: number,
  label: string,
): string {
  if (typeof v !== "string") throw new Error(`${label} inválido.`);
  const t = v.trim();
  if (t.length < min || t.length > max) throw new Error(`${label} inválido.`);
  return t;
}

export function optStr(v: unknown, max: number): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "string" || v.trim().length > max) return undefined;
  return v.trim();
}
