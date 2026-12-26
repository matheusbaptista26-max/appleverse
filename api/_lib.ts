// Shared server helpers for the Vercel functions: Postgres access (Neon),
// order (de)serialization, access control and the Mercado Pago Checkout Pro
// preference call. The Access Token is read ONLY from the MERCADO_PAGO_ACCESS_TOKEN
// environment variable (set in the Vercel dashboard) — it never ships in code.

import { createHash } from "node:crypto";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { COUPON_CODE, COUPON_RATE, PICKUP_OPTION, PICKUP_SHIPPING_LABEL, calcShipping, estimatedDeliveryDate, productById, shippingCharge } from "./_catalog.js";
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
): {
  items: OrderItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  shippingLabel: string;
  cep: string;
} {
  const built: OrderItem[] = [];
  for (const item of items) {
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
  const couponOk = (coupon ?? "").toUpperCase() === COUPON_CODE;
  const discountCents = couponOk
    ? Math.round(subtotalCents * COUPON_RATE)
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
  };
}

/**
 * Creates a Mercado Pago Checkout Pro preference directly against the MP API
 * using the production Access Token from the environment. Returns the
 * production init_point (never the sandbox one).
 */
export async function createPreference(order: {
  code: string;
  totalCents: number;
  items: OrderItem[];
  customerEmail: string;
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
  const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": order.code,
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

/** Creates the preference for a saved order and persists the outcome. */
export async function generateCheckoutLink(code: string): Promise<OrderRow> {
  const row = await loadOrder(code);
  if (!row) throw new Error("Pedido não encontrado.");
  if (row.status === "link_pronto" && row.init_point) return row;
  const sql = getSql();
  try {
    const items = JSON.parse(row.items_json) as OrderItem[];
    const { preferenceId, initPoint } = await createPreference({
      code: row.code,
      totalCents: row.total_cents,
      items,
      customerEmail: row.customer_email,
    });
    await sql`
      UPDATE orders
      SET status = 'link_pronto', preference_id = ${preferenceId},
          init_point = ${initPoint}, error = NULL, updated_at = now()
      WHERE code = ${code}`;
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : "Não foi possível gerar o link de pagamento no Mercado Pago.";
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
  };
}

/**
 * Sends the "order received" e-mail exactly once per order. The claim
 * (UPDATE ... WHERE email_created_sent_at IS NULL) runs before sending,
 * so concurrent calls cannot duplicate it; a failed send releases the
 * claim so a later retry (e.g. link regeneration) can try again.
 * No-ops without RESEND_API_KEY and never throws into checkout.
 */
export async function notifyOrderCreated(code: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  try {
    await ensureSchema();
    const sql = getSql();
    const claimed = (await sql`
      UPDATE orders SET email_created_sent_at = now(), updated_at = now()
      WHERE code = ${code} AND email_created_sent_at IS NULL
        AND status = 'link_pronto' AND init_point IS NOT NULL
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
 * is this order, the currency is BRL and the amount matches the order
 * total. On approval, records the payment and sends the paid e-mail
 * exactly once (same claim pattern as notifyOrderCreated).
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
  } | null;
  if (!payment?.status || !payment.external_reference) return null;
  if (expectedCode && payment.external_reference !== expectedCode) return null;
  const code = payment.external_reference;

  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE orders
    SET payment_id = ${paymentId}, payment_status = ${payment.status},
        updated_at = now()
    WHERE code = ${code}`;

  if (payment.status !== "approved") return payment.status;

  const row = await loadOrder(code);
  if (!row) return payment.status;
  const amountOk =
    payment.currency_id === "BRL" &&
    typeof payment.transaction_amount === "number" &&
    Math.abs(payment.transaction_amount * 100 - row.total_cents) < 1;
  if (!amountOk) {
    console.error(
      `Pagamento ${paymentId} aprovado mas valor/moeda não confere com o pedido ${code}; e-mail não enviado.`,
    );
    return payment.status;
  }

  await sql`
    UPDATE orders SET paid_at = COALESCE(paid_at, now()), updated_at = now()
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
   Counters live in Neon (shared across serverless instances, unlike an
   in-memory map) and buckets store only sha256 hashes. */
export const ORDER_IP_LIMIT_PER_HOUR = 10;
export const ORDER_EMAIL_LIMIT_PER_HOUR = 3;
export const ORDER_GLOBAL_LIMIT_PER_HOUR = 30;
export const RETRY_LIMIT_PER_HOUR = 10;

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
