// Client for the Vercel serverless routes in /api. Same shapes the Muse
// version used, so the storefront code is unchanged apart from transport.

export interface OrderItem {
  productId: string;
  name: string;
  color: string;
  storage: string;
  qty: number;
  unitCents: number;
}

export type PaymentMethod = "pix" | "cartao" | "outros";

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
  status: "aguardando_link" | "link_pronto" | "falhou";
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

export interface CreateOrderArgs {
  items: {
    productId: string;
    color: string;
    storage: string;
    qty: number;
  }[];
  coupon?: string;
  /** Chosen before the payment is created; the server recalculates
      the coupon from it (10% Pix, 5% card, none on boleto/others). */
  paymentMethod: PaymentMethod;
  shippingOptionId: "pac" | "sedex" | "expresso" | "retirada";
  customer: {
    name: string;
    email: string;
    phone: string;
    cep: string;
    address: string;
    city: string;
  };
}

export interface CardPaymentArgs {
  code: string;
  token?: string;
  /** Brick token created in the browser; card data never reaches us. */
  cardToken: string;
  paymentMethodId: string;
  issuerId?: string;
  installments: number;
  identification?: { type: string; number: string };
}

export interface CardPaymentResult {
  status: string;
  statusDetail: string | null;
  paymentId: string | null;
  threeDsInfo: { externalResourceUrl: string; creq: string } | null;
  order: Order | null;
}

export interface OrderCredential {
  code: string;
  token: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : "Algo deu errado. Tente novamente.";
    throw new Error(message);
  }
  return data as T;
}

/* The old admin key must never persist in the browser (audit M3) and
   price adjustment through the storefront is disabled (audit M4), so
   any legacy copy is removed on load and nothing reads or writes it. */
try {
  localStorage.removeItem("av-admin-key");
} catch {
  /* ignore */
}

export const api = {
  createOrder: (args: CreateOrderArgs) =>
    request<{ order: Order; accessToken: string }>("/api/orders", {
      method: "POST",
      body: JSON.stringify(args),
    }),

  getOrder: (args: { code: string; token?: string; paymentId?: string }) =>
    request<{ order: Order | null }>("/api/orders/get", {
      method: "POST",
      body: JSON.stringify(args),
    }),

  listOrders: (args: { limit: number; credentials: OrderCredential[] }) =>
    request<{ orders: Order[] }>("/api/orders/list", {
      method: "POST",
      body: JSON.stringify(args),
    }),

  retryCheckout: (args: { code: string; token?: string }) =>
    request<{ order: Order }>("/api/orders/retry", {
      method: "POST",
      body: JSON.stringify(args),
    }),

  /* Mercado Pago PUBLIC key for the Card Payment Brick (null while
     MERCADO_PAGO_PUBLIC_KEY is not set in Vercel). */
  getStore: (_args?: Record<string, never>) =>
    request<{
      priceOverrides: { productId: string; priceCents: number }[];
      mercadoPagoPublicKey: string | null;
    }>("/api/store"),

  payWithCard: (args: CardPaymentArgs) =>
    request<CardPaymentResult>("/api/orders/card-payment", {
      method: "POST",
      body: JSON.stringify(args),
    }),
};
