// AppleVerse catalog — the 11 iPhone SKUs plus the Apple Watch and Mac models,
// colors and prices the owner listed; main prices are the owner's
// suggested sale prices (sealed iPhones with Apple warranty). Shared by
// the client (display) and the server (price validation at checkout;
// client-sent prices are never trusted). Since 2026-12-24 the catalog is
// the ONLY price source: the old in-storefront price adjustment
// (price_overrides) is disabled so the storefront, the static
// /produto/<id> pages and the Merchant Center feed can never diverge.
// Changing a price means editing this catalog (all copies), regenerating
// the static pages/feed and republishing.
// Prices updated 2026-12-17 (owner-approved: at least R$ 500 margin
// after the coupon of the time; since 2026-12-28 the coupon is
// 10% OFF on Pix and 5% OFF on credit card, prices unchanged);
// Apple Watch Ultra 2 49 mm (2024) removed —
// catalog now has 30 products (11 iPhone, 7 Watch, 12 Mac).

export interface ColorOpt {
  name: string;
  hex: string;
}

export type CamStyle =
  | "triple"
  | "plateau"
  | "dual-v"
  | "dual-d"
  | "single-bar"
  | "single";

export interface Product {
  id: string;
  name: string;
  category: "iphone" | "watch" | "mac";
  gen: number;
  line: "pro" | "base" | "especial" | "watch" | "mac";
  screen: string;
  chip: string;
  cam: CamStyle;
  /** Main price in BRL. */
  price: number;
  /** Reference price in BRL, 0 when none. */
  old: number;
  /** [label, extra BRL over main price] — one tier per SKU. */
  storage: [string, number][];
  colors: ColorOpt[];
  badge: string;
}

const C: Record<string, ColorOpt> = {
  preto: { name: "Preto", hex: "#33363a" },
  branco: { name: "Branco", hex: "#f4f4f2" },
  azul: { name: "Azul", hex: "#5b84ae" },
  rosa: { name: "Rosa", hex: "#f2a9c4" },
  verde: { name: "Verde", hex: "#8fbdb2" },
  laranja: { name: "Laranja", hex: "#e87a3d" },
  bordo: { name: "Bordô", hex: "#6e2434" },
  vermelho: { name: "Vermelho", hex: "#b4232a" },
  black: { name: "Black", hex: "#1c1c1e" },
  starlight: { name: "Starlight", hex: "#e0d2bd" },
  silver: { name: "Silver", hex: "#c7c9cc" },
  midnight: { name: "Midnight", hex: "#2e3641" },
  dourado: { name: "Dourado", hex: "#c9a86a" },
  verdeWatch: { name: "Verde", hex: "#41584a" },
  naturalLaranja: { name: "Natural · pulseira Laranja", hex: "#e87a3d" },
  naturalAzul: { name: "Natural · pulseira Azul", hex: "#3f6391" },
  naturalBranca: { name: "Natural · pulseira Branca", hex: "#f4f4f2" },
  gray: { name: "Gray", hex: "#8e8e93" },
  gold: { name: "Gold", hex: "#e3c8a8" },
  spaceGray: { name: "Space Gray", hex: "#7d7e80" },
  spaceBlack: { name: "Space Black", hex: "#2e2c2e" },
};

function P(
  id: string,
  name: string,
  gen: number,
  line: Product["line"],
  screen: string,
  chip: string,
  cam: CamStyle,
  price: number,
  old: number,
  storageLabel: string,
  colorKeys: string[],
  badge = "",
): Product {
  return {
    id,
    name,
    category: "iphone",
    gen,
    line,
    screen,
    chip,
    cam,
    price,
    old,
    storage: [[storageLabel, 0]],
    colors: colorKeys.map((k) => {
      const c = C[k];
      if (!c) throw new Error(`unknown color ${k}`);
      return c;
    }),
    badge,
  };
}

function W(
  id: string,
  name: string,
  descriptor: string,
  size: string,
  price: number,
  colorKeys: string[],
  badge = "",
): Product {
  return {
    id,
    name,
    category: "watch",
    gen: 0,
    line: "watch",
    screen: size,
    chip: descriptor,
    cam: "single",
    price,
    old: 0,
    storage: [[size, 0]],
    colors: colorKeys.map((k) => {
      const c = C[k];
      if (!c) throw new Error(`unknown color ${k}`);
      return c;
    }),
    badge,
  };
}

function M(
  id: string,
  name: string,
  descriptor: string,
  chip: string,
  config: string,
  price: number,
  colorKeys: string[],
): Product {
  return {
    id,
    name,
    category: "mac",
    gen: 0,
    line: "mac",
    screen: descriptor,
    chip,
    cam: "single",
    price,
    old: 0,
    storage: [[config, 0]],
    colors: colorKeys.map((k) => {
      const c = C[k];
      if (!c) throw new Error(`unknown color ${k}`);
      return c;
    }),
    badge: "",
  };
}

export const PRODUCTS: Product[] = [
  P("iphone-18-pro-max-1tb", "iPhone 18 Pro Max 1 TB", 18, "pro", "6,9 pol.", "A20 Pro", "plateau", 15390, 0, "1 TB", ["preto", "azul", "bordo"], "Lançamento"),
  P("iphone-18-pro-max-512", "iPhone 18 Pro Max 512 GB", 18, "pro", "6,9 pol.", "A20 Pro", "plateau", 12690, 0, "512 GB", ["preto", "branco", "azul", "bordo"], "Lançamento"),
  P("iphone-18-pro-max-256", "iPhone 18 Pro Max 256 GB", 18, "pro", "6,9 pol.", "A20 Pro", "plateau", 11090, 0, "256 GB", ["preto", "branco", "bordo", "azul"], "Lançamento"),
  P("iphone-18-pro-512", "iPhone 18 Pro 512 GB", 18, "pro", "6,3 pol.", "A20 Pro", "plateau", 11275, 0, "512 GB", ["branco", "preto", "bordo"], "Lançamento"),
  P("iphone-18-pro-256", "iPhone 18 Pro 256 GB", 18, "pro", "6,3 pol.", "A20 Pro", "plateau", 10190, 0, "256 GB", ["preto", "azul", "bordo"], "Lançamento"),
  P("iphone-17-pro-max-512", "iPhone 17 Pro Max 512 GB", 17, "pro", "6,9 pol.", "A19 Pro", "plateau", 11110, 0, "512 GB", ["branco", "azul"]),
  P("iphone-17-pro-max-256", "iPhone 17 Pro Max 256 GB", 17, "pro", "6,9 pol.", "A19 Pro", "plateau", 10190, 0, "256 GB", ["laranja", "branco", "azul"]),
  P("iphone-17-pro-256", "iPhone 17 Pro 256 GB", 17, "pro", "6,3 pol.", "A19 Pro", "plateau", 8990, 0, "256 GB", ["laranja", "branco", "azul"]),
  P("iphone-17-256", "iPhone 17 256 GB", 17, "base", "6,3 pol.", "A19", "dual-v", 6990, 0, "256 GB", ["preto", "branco", "azul"]),
  P("iphone-16-128", "iPhone 16 128 GB", 16, "base", "6,1 pol.", "A18", "dual-v", 5790, 0, "128 GB", ["rosa", "azul", "verde", "branco", "preto"]),
  P("iphone-15-128", "iPhone 15 128 GB", 15, "base", "6,1 pol.", "A16 Bionic", "dual-d", 5290, 0, "128 GB", ["preto", "azul"]),
  W("watch-ultra-2-49-2023", "Apple Watch Ultra 2 49 mm (2023)", "Ultra 2 · 2023", "49 mm", 6090, ["naturalLaranja", "naturalAzul", "naturalBranca"]),
  W("watch-series-10-46", "Apple Watch Série 10 46 mm", "Série 10", "46 mm", 4390, ["dourado", "starlight", "preto"], "Destaque"),
  W("watch-series-10-42", "Apple Watch Série 10 42 mm", "Série 10", "42 mm", 4090, ["preto", "rosa", "dourado"], "Destaque"),
  W("watch-series-9-45", "Apple Watch Série 9 45 mm", "Série 9", "45 mm", 3630, ["starlight", "midnight", "silver", "rosa"]),
  W("watch-series-9-41", "Apple Watch Série 9 41 mm", "Série 9", "41 mm", 3553, ["midnight", "starlight"]),
  W("watch-se-44-2gen", "Apple Watch SE 44 mm (2ª geração)", "SE · 2ª geração", "44 mm", 2990, ["black", "starlight"], "Destaque"),
  W("watch-se-40-2gen", "Apple Watch SE 40 mm (2ª geração)", "SE · 2ª geração", "40 mm", 2890, ["preto", "silver"], "Destaque"),
  M("macbook-pro-m3-max-16-48-1tb", "MacBook Pro 16\" M3 Max · 48 GB + 1 TB", "Tela de 16 pol.", "Apple M3 Max", "48 GB + 1 TB", 32990, ["silver", "spaceBlack"]),
  M("macbook-pro-m3-max-16-36-1tb", "MacBook Pro 16\" M3 Max · 36 GB + 1 TB", "Tela de 16 pol.", "Apple M3 Max", "36 GB + 1 TB", 27990, ["silver", "spaceBlack"]),
  M("macbook-air-m2-15-16-1tb", "MacBook Air 15\" M2 · 16 GB + 1 TB (A2941)", "Tela de 15 pol.", "Apple M2", "16 GB + 1 TB", 14590, ["midnight"]),
  M("macbook-air-m3-15-16-512", "MacBook Air 15\" M3 · 16 GB + 512 GB", "Tela de 15 pol.", "Apple M3", "16 GB + 512 GB", 12390, ["starlight", "spaceGray", "silver", "midnight"]),
  M("macbook-air-m3-13-16-512", "MacBook Air 13\" M3 · 16 GB + 512 GB", "Tela de 13 pol.", "Apple M3", "16 GB + 512 GB", 11090, ["starlight", "midnight"]),
  M("macbook-air-m3-13-8-512", "MacBook Air 13\" M3 · 8 GB + 512 GB", "Tela de 13 pol.", "Apple M3", "8 GB + 512 GB", 10190, ["starlight", "spaceGray"]),
  M("macbook-air-m3-15-8-256", "MacBook Air 15\" M3 · 8 GB + 256 GB", "Tela de 15 pol.", "Apple M3", "8 GB + 256 GB", 8990, ["starlight", "spaceGray", "silver", "midnight"]),
  M("macbook-air-m3-13-8-256", "MacBook Air 13\" M3 · 8 GB + 256 GB", "Tela de 13 pol.", "Apple M3", "8 GB + 256 GB", 7990, ["starlight", "spaceGray", "silver", "midnight"]),
  M("macbook-air-m2-13-8-256", "MacBook Air 13\" M2 · 8 GB + 256 GB (A2681)", "Tela de 13 pol.", "Apple M2", "8 GB + 256 GB", 7590, ["starlight", "spaceGray", "silver"]),
  M("macbook-air-m1-13-8-256", "MacBook Air 13\" M1 · 8 GB + 256 GB (A2337)", "Tela de 13 pol.", "Apple M1", "8 GB + 256 GB", 6390, ["gray", "gold"]),
  M("mac-mini-m2-8-512", "Mac mini M2 · 8 GB + 512 GB (A2686)", "Desktop compacto", "Apple M2", "8 GB + 512 GB", 6490, ["silver"]),
  M("mac-mini-m2-8-256", "Mac mini M2 · 8 GB + 256 GB", "Desktop compacto", "Apple M2", "8 GB + 256 GB", 5690, ["silver"]),
];

export const productById = (id: string): Product | undefined =>
  PRODUCTS.find((p) => p.id === id);

/**
 * "Especificações confirmadas" for the product detail: only data already
 * confirmed in this catalog/site (screen/chip/storage or size/config,
 * colors, model code when it is part of the catalog name, new/sealed,
 * Apple 1-year warranty, legal warranty and nota fiscal). Nothing here
 * states connectivity, box contents, strap, ports, keyboard, weight or
 * SIM — those were never confirmed with the supplier and must not be
 * invented.
 */
export function confirmedSpecs(p: Product): Array<[string, string]> {
  const specs: Array<[string, string]> = [];
  const modelCode = p.name.match(/\((A\d{4})\)/)?.[1];
  if (p.category === "watch") {
    specs.push(["Modelo", p.chip]);
    specs.push(["Tamanho da caixa", p.screen]);
  } else if (p.category === "mac") {
    specs.push([p.id.startsWith("mac-mini") ? "Formato" : "Tela", p.screen]);
    specs.push(["Chip", p.chip]);
    specs.push(["Memória e armazenamento", p.storage[0]?.[0] ?? ""]);
  } else {
    specs.push(["Tela", p.screen]);
    specs.push(["Chip", p.chip]);
    specs.push(["Armazenamento", p.storage[0]?.[0] ?? ""]);
  }
  if (modelCode) specs.push(["Código do modelo", modelCode]);
  specs.push(["Cores disponíveis", p.colors.map((c) => c.name).join(", ")]);
  specs.push(["Condição", "Produto novo e lacrado"]);
  specs.push([
    "Garantia",
    "Garantia Apple de 1 ano e garantia legal de 90 dias (CDC)",
  ]);
  specs.push(["Nota fiscal", "Com nota fiscal"]);
  return specs;
}

export const COUPON_CODE = "APPLEVERSE10";

/* Coupon by payment method (owner decision, 2026-12-28): APPLEVERSE10
   is 10% OFF on Pix and 5% OFF on credit card; boleto, account
   balance and every other method get NO coupon discount. The customer
   picks the method before the payment is created and the server
   recalculates the discount from that choice — the discount is locked
   into how the payment is built (direct Pix payment, card-only
   Checkout Pro preference, or plain preference), never applied after
   the customer picks a method inside Mercado Pago. Catalog prices are
   unchanged by this rule. */
export type PaymentMethod = "pix" | "cartao" | "outros";
export const COUPON_PIX_RATE = 0.1;
export const COUPON_CARD_RATE = 0.05;

/** Coupon rate for a chosen payment method (0 for boleto/others). */
export function couponRateFor(method: PaymentMethod): number {
  if (method === "pix") return COUPON_PIX_RATE;
  if (method === "cartao") return COUPON_CARD_RATE;
  return 0;
}

/**
 * Normalizes an untrusted payment-method value. Anything that is not
 * exactly "pix" or "cartao" becomes "outros" (no coupon discount) —
 * a discount is never granted by default.
 */
export function normalizePaymentMethod(value: unknown): PaymentMethod {
  return value === "pix" || value === "cartao" ? value : "outros";
}

/** Short pt-BR name of a payment method, for summaries and e-mails. */
export function paymentMethodLabel(
  method: PaymentMethod | null | undefined,
): string {
  if (method === "pix") return "Pix";
  if (method === "cartao") return "cartão de crédito";
  if (method === "outros") return "boleto e outros meios";
  return "Mercado Pago";
}

/**
 * Discount line label naming the coupon and the method it applied to,
 * e.g. "Cupom APPLEVERSE10 no Pix (10% OFF)". Legacy orders without a
 * stored method keep the plain coupon label.
 */
export function couponDiscountLabel(
  method: PaymentMethod | null | undefined,
): string {
  if (method === "pix") return `Cupom ${COUPON_CODE} no Pix (10% OFF)`;
  if (method === "cartao")
    return `Cupom ${COUPON_CODE} no cartão (5% OFF)`;
  return `Cupom ${COUPON_CODE}`;
}

/** PAC is free when the discounted subtotal reaches this (BRL). */
export const FREE_PAC_THRESHOLD = 4999;

/* ---------- order quantity caps (audit 2026-12-26, M3) ----------
   The store has no own stock and buys per sale from a single supplier,
   so an online order is capped at 3 units of the same product and
   5 units in total. Bigger orders are quoted over WhatsApp instead of
   going through checkout with a fixed freight. The caps are validated
   on the server (duplicate lines consolidated first); the client
   mirrors them in its quantity selectors. Freight and the free-PAC
   threshold are unchanged for orders within the caps. */
export const MAX_QTY_PER_PRODUCT = 3;
export const MAX_QTY_PER_ORDER = 5;

export interface QtyLine {
  productId: string;
  color: string;
  storage: string;
  qty: number;
}

/** Merges duplicate lines (same product + color + storage) into one. */
export function consolidateQtyLines<T extends QtyLine>(items: T[]): T[] {
  const merged = new Map<string, T>();
  for (const item of items) {
    const key = `${item.productId}\u0000${item.color}\u0000${item.storage}`;
    const existing = merged.get(key);
    if (existing) existing.qty += item.qty;
    else merged.set(key, { ...item });
  }
  return [...merged.values()];
}

/**
 * Friendly pt-BR message when the caps are exceeded, else null.
 * Works on consolidated or raw lines: quantities are summed per
 * product either way, so splitting a product across lines/colors
 * cannot bypass the per-product cap.
 */
export function qtyLimitError(
  items: ReadonlyArray<{ productId: string; qty: number }>,
): string | null {
  const perProduct = new Map<string, number>();
  let total = 0;
  for (const item of items) {
    perProduct.set(
      item.productId,
      (perProduct.get(item.productId) ?? 0) + item.qty,
    );
    total += item.qty;
  }
  if ([...perProduct.values()].some((q) => q > MAX_QTY_PER_PRODUCT)) {
    return `O limite online é de ${MAX_QTY_PER_PRODUCT} unidades por produto. Para um pedido maior, fale com a gente no WhatsApp (19) 3195-1955 que montamos um orçamento para você.`;
  }
  if (total > MAX_QTY_PER_ORDER) {
    return `O limite online é de ${MAX_QTY_PER_ORDER} unidades por pedido. Para um pedido maior, fale com a gente no WhatsApp (19) 3195-1955 que montamos um orçamento para você.`;
  }
  return null;
}

/* ---------- delivery calculator ---------- */

export interface ShipOption {
  id: "pac" | "sedex" | "expresso" | "retirada";
  name: string;
  days: string;
  /** BRL */
  price: number;
}

export interface ShipInfo {
  cep: string;
  region: string;
  opts: ShipOption[];
}

/**
 * Pickup in Campinas: a real checkout option with R$ 0 freight, validated
 * on the server like the delivery options. It needs no delivery address —
 * only the customer's contact/identification data — and the day/time are
 * scheduled over WhatsApp after the payment is approved.
 */
export const PICKUP_OPTION: ShipOption = {
  id: "retirada",
  name: "Retirada em Campinas (agendar pelo WhatsApp)",
  days: "Agendar pelo WhatsApp após o pagamento aprovado",
  price: 0,
};

/** Stored shipping label for a pickup order (clear in Meus pedidos). */
export const PICKUP_SHIPPING_LABEL =
  "Retirada em Campinas (agendar pelo WhatsApp) · Frete R$ 0";

export function isPickupShippingLabel(label: string): boolean {
  return label.startsWith("Retirada em Campinas");
}

// first CEP digit -> [region, PAC price, PAC days, SEDEX price, SEDEX days]
// Owner rule: total delivery time is 7–10 business days from payment
// confirmation, including up to 3 business days to buy/prepare the
// product plus transport. PAC is slowest (9–10), SEDEX is 7–9 and
// Expresso (Grande São Paulo) is 7–8.
const REGIONS: Record<string, [string, number, string, number, string]> = {
  "0": ["Grande São Paulo", 19.9, "9–10 dias úteis", 34.9, "7–9 dias úteis"],
  "1": ["Interior de São Paulo", 24.9, "9–10 dias úteis", 42.9, "7–9 dias úteis"],
  "2": ["Rio de Janeiro e Espírito Santo", 29.9, "9–10 dias úteis", 52.9, "7–9 dias úteis"],
  "3": ["Minas Gerais", 29.9, "9–10 dias úteis", 52.9, "7–9 dias úteis"],
  "4": ["Bahia e Sergipe", 39.9, "9–10 dias úteis", 74.9, "7–9 dias úteis"],
  "5": ["Pernambuco, Alagoas, Paraíba e Rio Grande do Norte", 44.9, "9–10 dias úteis", 84.9, "7–9 dias úteis"],
  "6": ["Ceará, Piauí, Maranhão, Pará, Amapá, Amazonas, Roraima e Acre", 54.9, "9–10 dias úteis", 109.9, "7–9 dias úteis"],
  "7": ["Distrito Federal, Goiás, Tocantins, Mato Grosso, Mato Grosso do Sul e Rondônia", 39.9, "9–10 dias úteis", 74.9, "7–9 dias úteis"],
  "8": ["Paraná e Santa Catarina", 29.9, "9–10 dias úteis", 52.9, "7–9 dias úteis"],
  "9": ["Rio Grande do Sul", 34.9, "9–10 dias úteis", 62.9, "7–9 dias úteis"],
};

export function calcShipping(cepRaw: string): ShipInfo | null {
  const cep = cepRaw.replace(/\D/g, "");
  if (cep.length !== 8) return null;
  const first = cep[0] ?? "";
  const r = REGIONS[first];
  if (!r) return null;
  const opts: ShipOption[] = [
    { id: "pac", name: "PAC (econômico)", days: r[2], price: r[1] },
    { id: "sedex", name: "SEDEX (rápido)", days: r[4], price: r[3] },
  ];
  if (first === "0") {
    opts.push({
      id: "expresso",
      name: "Expresso (prioritário)",
      days: "7–8 dias úteis",
      price: 49.9,
    });
  }
  return { cep: `${cep.slice(0, 5)}-${cep.slice(5)}`, region: r[0], opts };
}

/** Effective shipping charge in BRL for a chosen option. */
export function shippingCharge(
  option: ShipOption,
  discountedSubtotal: number,
): number {
  if (option.id === "retirada") return 0;
  if (option.id === "pac" && discountedSubtotal >= FREE_PAC_THRESHOLD) return 0;
  return option.price;
}

/* ---------- Google Customer Reviews: estimated delivery date ---------- */

/**
 * Largest business-day count in a shipping option label such as
 * "9–10 dias úteis" (→ 10) or "7–8 dias úteis" (→ 8). Falls back to 10,
 * the store's maximum promised prazo, when no count can be read.
 */
export function maxBusinessDays(daysLabel: string): number {
  const range = daysLabel.match(/(\d+)\s*[–—-]\s*(\d+)/);
  if (range?.[2]) return Number(range[2]);
  const single = daysLabel.match(/(\d+)/);
  if (single?.[1]) return Number(single[1]);
  return 10;
}

/** Adds business days (Mon–Fri) to a date; returns a new Date. */
export function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from.getTime());
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) added += 1;
  }
  return d;
}

/**
 * Estimated delivery date in YYYY-MM-DD (the format Google Customer
 * Reviews requires), derived from the order date plus the slowest
 * prazo in the stored shipping label (e.g. "PAC · 9–10 dias úteis · …").
 */
export function estimatedDeliveryDate(
  createdAt: Date,
  shippingLabel: string,
): string {
  /* Pickup has no transport prazo to promise: the scheduling happens
     over WhatsApp after payment approval. The date still feeds the
     Google Customer Reviews opt-in, so it uses the store's maximum
     prazo (10 business days) as a conservative estimate. */
  const days = isPickupShippingLabel(shippingLabel)
    ? 10
    : maxBusinessDays(shippingLabel);
  const d = addBusinessDays(createdAt, days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
