// Shared server helpers for the Vercel functions: Postgres access (Neon),
// order (de)serialization, access control and the Mercado Pago Checkout Pro
// preference call. The Access Token is read ONLY from the MERCADO_PAGO_ACCESS_TOKEN
// environment variable (set in the Vercel dashboard) — it never ships in code.

import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { COUPON_CODE, COUPON_RATE, PICKUP_OPTION, PICKUP_SHIPPING_LABEL, calcShipping, estimatedDeliveryDate, productById, shippingCharge } from "./_catalog.js";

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
      /* price_overrides is legacy and disabled (2026-12-24, audit M4):
         the catalog is the only price source, so the table is no longer
         created or read. If it exists from before, its rows are ignored. */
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

/* ---------- tiny request/response helpers (no framework) ---------- */

export interface Req {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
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
