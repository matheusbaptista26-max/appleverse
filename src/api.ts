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
}

export interface CreateOrderArgs {
  items: {
    productId: string;
    color: string;
    storage: string;
    qty: number;
  }[];
  coupon?: string;
  shippingOptionId: "pac" | "sedex" | "expresso";
  customer: {
    name: string;
    email: string;
    phone: string;
    cep: string;
    address: string;
    city: string;
  };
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

function adminKey(): string {
  try {
    const raw = localStorage.getItem("av-admin-key");
    return raw ? (JSON.parse(raw) as string) : "";
  } catch {
    return "";
  }
}

export const api = {
  getStore: () =>
    request<{ priceOverrides: { productId: string; priceCents: number }[] }>(
      "/api/store",
    ),

  createOrder: (args: CreateOrderArgs) =>
    request<{ order: Order; accessToken: string }>("/api/orders", {
      method: "POST",
      body: JSON.stringify(args),
    }),

  getOrder: (args: { code: string; token?: string }) =>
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

  setPrice: (args: { productId: string; priceCents: number | null }) =>
    request<{ ok: boolean }>("/api/store/set-price", {
      method: "POST",
      body: JSON.stringify({ ...args, adminKey: adminKey() }),
    }),
};
