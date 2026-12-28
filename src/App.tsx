import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api, type CreateOrderArgs, type Order } from "./api";
import {
  COUPON_CODE,
  COUPON_PIX_RATE,
  FREE_PAC_THRESHOLD,
  MAX_QTY_PER_ORDER,
  MAX_QTY_PER_PRODUCT,
  PICKUP_OPTION,
  PRODUCTS,
  calcShipping,
  confirmedSpecs,
  couponDiscountLabel,
  couponRateFor,
  isPickupShippingLabel,
  paymentMethodLabel,
  productById,
  qtyLimitError,
  shippingCharge,
  type PaymentMethod,
  type Product,
  type ShipInfo,
} from "./catalog";
import logoAppleVerseImg from "./src/assets/logo-appleverse.png";
import iphone18ProMaxPretoImg from "./src/assets/products/iphone-18-pro-max-preto.jpg";
import iphone18ProMaxBrancoImg from "./src/assets/products/iphone-18-pro-max-branco.jpg";
import iphone18ProMaxAzulImg from "./src/assets/products/iphone-18-pro-max-azul.jpg";
import iphone18ProMaxBordoImg from "./src/assets/products/iphone-18-pro-max-bordo.jpg";
import iphone18ProPretoImg from "./src/assets/products/iphone-18-pro-preto.jpg";
import iphone18ProBrancoImg from "./src/assets/products/iphone-18-pro-branco.jpg";
import iphone18ProAzulImg from "./src/assets/products/iphone-18-pro-azul.jpg";
import iphone18ProBordoImg from "./src/assets/products/iphone-18-pro-bordo.jpg";
import iphone17ProMaxLaranjaImg from "./src/assets/products/iphone-17-pro-max-laranja.jpg";
import iphone17ProMaxBrancoImg from "./src/assets/products/iphone-17-pro-max-branco.jpg";
import iphone17ProMaxAzulImg from "./src/assets/products/iphone-17-pro-max-azul.jpg";
import iphone17ProLaranjaImg from "./src/assets/products/iphone-17-pro-laranja.jpg";
import iphone17ProBrancoImg from "./src/assets/products/iphone-17-pro-branco.jpg";
import iphone17ProAzulImg from "./src/assets/products/iphone-17-pro-azul.jpg";
import iphone17PretoImg from "./src/assets/products/iphone-17-preto.jpg";
import iphone17BrancoImg from "./src/assets/products/iphone-17-branco.jpg";
import iphone17AzulImg from "./src/assets/products/iphone-17-azul.jpg";
import iphone16RosaImg from "./src/assets/products/iphone-16-rosa.jpg";
import iphone16AzulImg from "./src/assets/products/iphone-16-azul.jpg";
import iphone16VerdeImg from "./src/assets/products/iphone-16-verde.jpg";
import iphone16BrancoImg from "./src/assets/products/iphone-16-branco.jpg";
import iphone16PretoImg from "./src/assets/products/iphone-16-preto.jpg";
import iphone15PretoImg from "./src/assets/products/iphone-15-preto.jpg";
import iphone15AzulImg from "./src/assets/products/iphone-15-azul.jpg";
import watchUltra2VerdeImg from "./src/assets/products/watch-ultra-2-verde.jpg";
import watchUltra2AzulImg from "./src/assets/products/watch-ultra-2-azul.jpg";
import watchUltra2PretoImg from "./src/assets/products/watch-ultra-2-preto.jpg";
import watchUltra2NaturalLaranjaImg from "./src/assets/products/watch-ultra-2-natural-laranja.jpg";
import watchUltra2NaturalAzulImg from "./src/assets/products/watch-ultra-2-natural-azul.jpg";
import watchUltra2NaturalBrancaImg from "./src/assets/products/watch-ultra-2-natural-branca.jpg";
import watchSeries10PretoImg from "./src/assets/products/watch-series-10-preto.jpg";
import watchSeries10RosaImg from "./src/assets/products/watch-series-10-rosa.jpg";
import watchSeries10DouradoImg from "./src/assets/products/watch-series-10-dourado.jpg";
import watchSeries10StarlightImg from "./src/assets/products/watch-series-10-starlight.jpg";
import watchSeries9StarlightImg from "./src/assets/products/watch-series-9-starlight.jpg";
import watchSeries9MidnightImg from "./src/assets/products/watch-series-9-midnight.jpg";
import watchSeries9SilverImg from "./src/assets/products/watch-series-9-silver.jpg";
import watchSeries9RosaImg from "./src/assets/products/watch-series-9-rosa.jpg";
import watchSePretoImg from "./src/assets/products/watch-se-preto.jpg";
import watchSeStarlightImg from "./src/assets/products/watch-se-starlight.jpg";
import watchSeSilverImg from "./src/assets/products/watch-se-silver.jpg";
import macbookPro16SilverImg from "./src/assets/products/macbook-pro-16-silver.jpg";
import macbookPro16SpaceBlackImg from "./src/assets/products/macbook-pro-16-space-black.jpg";
import macbookAir15StarlightImg from "./src/assets/products/macbook-air-15-starlight.jpg";
import macbookAir15SpaceGrayImg from "./src/assets/products/macbook-air-15-space-gray.jpg";
import macbookAir15SilverImg from "./src/assets/products/macbook-air-15-silver.jpg";
import macbookAir15MidnightImg from "./src/assets/products/macbook-air-15-midnight.jpg";
import macbookAir13StarlightImg from "./src/assets/products/macbook-air-13-starlight.jpg";
import macbookAir13SpaceGrayImg from "./src/assets/products/macbook-air-13-space-gray.jpg";
import macbookAir13SilverImg from "./src/assets/products/macbook-air-13-silver.jpg";
import macbookAir13MidnightImg from "./src/assets/products/macbook-air-13-midnight.jpg";
import macbookAirM1GrayImg from "./src/assets/products/macbook-air-m1-gray.jpg";
import macbookAirM1GoldImg from "./src/assets/products/macbook-air-m1-gold.jpg";
import macMiniM2SilverImg from "./src/assets/products/mac-mini-m2-silver.jpg";

interface CartItem {
  productId: string;
  colorName: string;
  colorHex: string;
  storage: string;
  qty: number;
}

const BRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const BRLCents = (c: number) => BRL(c / 100);

/* Google tags — GA4, Google Tag Manager and the Google Ads tag
   (AW-18626422189, conta 342-045-5344) — load only after cookie
   consent (loadGoogleTags) and NEVER on the order confirmation route
   (/pedido/<code>): no exception. In particular the Google Ads
   "Compra" conversion does NOT fire on that page anymore (explicit
   owner decision, audit 2026-12-26 M1): the order's personal token
   arrives in that URL, so no Google analytics/advertising tag may
   load there, even though that means an approved purchase is not
   measured by the Ads tag on /pedido/*. The only purchase-adjacent
   signal left is the GA4 "pedido_criado" event at order creation
   (trackOrderCreated), outside the order route. */
const GA4_MEASUREMENT_ID = "G-QHWZN58M7J";
/* Consentimento de cookies (LGPD/ANPD): Google Analytics (GA4), Google
   Tag Manager, tag do Google Ads e Google Avaliações do Consumidor só
   carregam/disparam depois do aceite no banner de cookies. A escolha
   fica guardada no localStorage ("accepted"/"rejected") e o banner não
   reaparece; recusar não afeta a loja nem o checkout. As tags não são
   mais carregadas no index.html — loadGoogleTags injeta os scripts. */
const COOKIE_CONSENT_KEY = "av-cookie-consent";
type CookieConsent = "accepted" | "rejected";

function readCookieConsent(): CookieConsent | null {
  try {
    const v = localStorage.getItem(COOKIE_CONSENT_KEY);
    return v === "accepted" || v === "rejected" ? v : null;
  } catch {
    return null;
  }
}

function hasCookieConsent(): boolean {
  return readCookieConsent() === "accepted";
}

let googleTagsLoaded = false;

/* Order confirmation route (/pedido/<code>, ?pedido=<code> or
   #/pedido/<code>): the personal access token arrives in this URL
   (e-mail link), so GA4/GTM/Google Ads page tags must never load
   here — their page_view would carry the full URL. The token is
   stripped from the address bar as soon as it is read
   (parseConfirmationRoute) and this route also gets noindex. There
   is NO exception: GA4, GTM and the Google Ads tag never load here
   and no analytics/advertising event fires from this route — the
   approved-purchase Ads conversion included. */
function isOrderRoute(): boolean {
  try {
    const url = new URL(window.location.href);
    return (
      /\/pedido\//.test(url.pathname) ||
      !!url.searchParams.get("pedido") ||
      /^#\/?pedido\//.test(url.hash)
    );
  } catch {
    return false;
  }
}

function loadGoogleTags() {
  if (googleTagsLoaded || !hasCookieConsent() || isOrderRoute()) return;
  googleTagsLoaded = true;
  const w = window as unknown as {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  };
  w.dataLayer = w.dataLayer ?? [];
  if (typeof w.gtag !== "function") {
    w.gtag = function () {
      w.dataLayer?.push(arguments);
    };
  }
  w.gtag("js", new Date());
  w.gtag("config", GA4_MEASUREMENT_ID);
  w.gtag("config", "AW-18626422189");
  const addScript = (src: string) => {
    const s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  };
  addScript("https://www.googletagmanager.com/gtm.js?id=GTM-PXGQ2B95");
  addScript(
    `https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`,
  );
}

const firedOrderCreated = new Set<string>();

function gtagEvent(name: string, params: Record<string, unknown>) {
  /* Sem aceite de cookies, nenhum evento de analytics/publicidade sai.
     Na rota do pedido (/pedido/*) também não sai nada — sem exceção:
     nenhuma tag do Google (GA4, GTM ou Ads) carrega ali. */
  if (!hasCookieConsent() || isOrderRoute()) return;
  loadGoogleTags();
  const w = window as unknown as {
    gtag?: (...args: unknown[]) => void;
  };
  w.gtag?.("event", name, params);
}

/* Secondary observation signal only: an order was created and its
   Mercado Pago payment link generated, but the payment may never
   happen. Sent to GA4 as "pedido_criado" (send_to pins it there); it
   never fires the Google Ads conversion, so it cannot drive bidding. */
function trackOrderCreated(order: { code: string; totalCents: number }) {
  if (!hasCookieConsent()) return;
  if (firedOrderCreated.has(order.code)) return;
  firedOrderCreated.add(order.code);
  try {
    gtagEvent("pedido_criado", {
      send_to: GA4_MEASUREMENT_ID,
      value: order.totalCents / 100,
      currency: "BRL",
      transaction_id: order.code,
    });
  } catch {
    /* analytics must never break checkout */
  }
}

/* Google Customer Reviews (Avaliações do Consumidor) — merchant_id
   5929027925, fornecido pelo dono da loja a partir do Merchant Center.
   O opt-in só roda na página de confirmação do pedido, com os dados
   reais daquele pedido vindos do servidor: order_id = código do
   pedido, email = e-mail do cliente, delivery_country = "BR" e
   estimated_delivery_date em YYYY-MM-DD calculada do prazo gravado
   no pedido. O catálogo não tem GTIN, então o campo opcional
   "products" é omitido — nenhum GTIN é inventado. */
const GOOGLE_MERCHANT_ID = 5929027925;
const firedGoogleReviews = new Set<string>();

interface GoogleReviewsOrder {
  code: string;
  customerEmail: string;
  deliveryCountry: string;
  estimatedDeliveryDate: string;
}

function triggerGoogleReviewsOptIn(order: GoogleReviewsOrder) {
  if (!hasCookieConsent()) return;
  if (firedGoogleReviews.has(order.code)) return;
  firedGoogleReviews.add(order.code);
  try {
    const w = window as unknown as {
      renderOptIn?: () => void;
      gapi?: {
        load: (name: string, cb: () => void) => void;
        surveyoptin: { render: (cfg: Record<string, unknown>) => void };
      };
    };
    w.renderOptIn = function () {
      w.gapi?.load("surveyoptin", function () {
        w.gapi?.surveyoptin.render({
          merchant_id: GOOGLE_MERCHANT_ID,
          order_id: order.code,
          email: order.customerEmail,
          delivery_country: order.deliveryCountry,
          estimated_delivery_date: order.estimatedDeliveryDate,
        });
      });
    };
    if (w.gapi) {
      w.renderOptIn();
      return;
    }
    if (
      !document.querySelector(
        'script[src^="https://apis.google.com/js/platform.js"]',
      )
    ) {
      const s = document.createElement("script");
      s.src = "https://apis.google.com/js/platform.js?onload=renderOptIn";
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
    /* If the script tag already exists but platform.js has not loaded
       yet, it calls window.renderOptIn (set above) when it arrives. */
  } catch {
    /* reviews must never break the confirmation page */
  }
}

/* ---------- order confirmation page route ----------
   The confirmation page lives on this same domain and is reached as
   /pedido/<code> (the Mercado Pago back_url on appleverse.com.br),
   ?pedido=<code>, or #/pedido/<code> (in-app navigation). An optional
   token comes from ?token= / #/pedido/<code>?token=; when absent, the
   access token saved in this browser at checkout is used. The Mercado
   Pago return also carries the payment result (status /
   collection_status + external_reference), parsed into
   paymentApproved — true only for an approved payment of this order. */
function parseConfirmationRoute(): {
  code: string;
  token?: string;
  paymentApproved: boolean;
  paymentId?: string;
} | null {
  try {
    const url = new URL(window.location.href);
    const fromPath = url.pathname.match(/\/pedido\/([A-Za-z0-9-]+)/)?.[1];
    const fromQuery = url.searchParams.get("pedido") ?? undefined;
    let fromHash: string | undefined;
    let hashToken: string | undefined;
    let hashParams: URLSearchParams | null = null;
    const hash = url.hash.replace(/^#\/?/, "");
    const [hashPath, hashQuery] = hash.split("?");
    if (hashPath?.startsWith("pedido/")) {
      fromHash = hashPath.slice("pedido/".length).split("/")[0];
    }
    if (hashQuery) {
      hashParams = new URLSearchParams(hashQuery);
      hashToken = hashParams.get("token") ?? undefined;
    }
    const code = fromPath ?? fromQuery ?? fromHash;
    if (!code) return null;
    /* Mercado Pago appends the payment result to the back_url return:
       status / collection_status is "approved" only when the payment
       was approved, and external_reference is the order code. Pending,
       in_process, rejected — or no return params at all — must not
       count as a purchase. */
    const mpParam = (name: string) =>
      url.searchParams.get(name) ?? hashParams?.get(name) ?? undefined;
    const paymentStatus = mpParam("status") ?? mpParam("collection_status");
    const externalReference = mpParam("external_reference");
    const paymentApproved =
      paymentStatus === "approved" &&
      (externalReference === undefined || externalReference === code);
    const token = url.searchParams.get("token") ?? hashToken ?? undefined;
    if (token) {
      /* The token is the order's only credential: remove it from the
         address bar (history.replaceState) as soon as it is read, so
         it does not linger in history, screenshots, shared URLs or
         any analytics page_view. The caller keeps it in memory and
         saves it to av-order-credentials, so the e-mail link and
         "Meus pedidos" keep working after a reload. */
      try {
        const clean = new URL(window.location.href);
        clean.searchParams.delete("token");
        if (hashQuery && hashParams) {
          hashParams.delete("token");
          const rest = hashParams.toString();
          clean.hash = `#/${hashPath ?? ""}${rest ? `?${rest}` : ""}`;
        }
        window.history.replaceState(
          null,
          "",
          clean.pathname + clean.search + clean.hash,
        );
      } catch {
        /* if the URL cannot be rewritten, the in-memory token still works */
      }
    }
    return {
      code,
      paymentId: mpParam("payment_id") ?? mpParam("collection_id"),
      token,
      paymentApproved,
    };
  } catch {
    return null;
  }
}

/* ---------- product deep link ----------
   The static /produto/<id> pages (Merchant Center feed landing pages)
   point their Comprar button at /?produto=<id>; the store opens that
   product's detail (color/storage/quantity, add to bag / buy now) on
   load. Unknown ids — and order-confirmation URLs — are ignored and
   the home renders as usual. */
function parseProductRoute(): string | null {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("pedido") || /\/pedido\//.test(url.pathname)) {
      return null;
    }
    const id = url.searchParams.get("produto");
    return id && productById(id) ? id : null;
  } catch {
    return null;
  }
}

/** "2026-12-18" → "sexta-feira, 18 de dezembro de 2026" (pt-BR). */
function formatDeliveryDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/* ---------- real product photos, one per model and color ---------- */

const PRODUCT_IMAGES: Record<string, Record<string, string>> = {
  "iphone-18-pro-max": { "Preto": iphone18ProMaxPretoImg, "Branco": iphone18ProMaxBrancoImg, "Azul": iphone18ProMaxAzulImg, "Bordô": iphone18ProMaxBordoImg },
  "iphone-18-pro": { "Preto": iphone18ProPretoImg, "Branco": iphone18ProBrancoImg, "Azul": iphone18ProAzulImg, "Bordô": iphone18ProBordoImg },
  "iphone-17-pro-max": { "Laranja": iphone17ProMaxLaranjaImg, "Branco": iphone17ProMaxBrancoImg, "Azul": iphone17ProMaxAzulImg },
  "iphone-17-pro": { "Laranja": iphone17ProLaranjaImg, "Branco": iphone17ProBrancoImg, "Azul": iphone17ProAzulImg },
  "iphone-17": { "Preto": iphone17PretoImg, "Branco": iphone17BrancoImg, "Azul": iphone17AzulImg },
  "iphone-16": { "Rosa": iphone16RosaImg, "Azul": iphone16AzulImg, "Verde": iphone16VerdeImg, "Branco": iphone16BrancoImg, "Preto": iphone16PretoImg },
  "iphone-15": { "Preto": iphone15PretoImg, "Azul": iphone15AzulImg },
  "watch-ultra-2": { "Verde": watchUltra2VerdeImg, "Azul": watchUltra2AzulImg, "Preto": watchUltra2PretoImg, "Natural · pulseira Laranja": watchUltra2NaturalLaranjaImg, "Natural · pulseira Azul": watchUltra2NaturalAzulImg, "Natural · pulseira Branca": watchUltra2NaturalBrancaImg },
  "watch-series-10": { "Preto": watchSeries10PretoImg, "Rosa": watchSeries10RosaImg, "Dourado": watchSeries10DouradoImg, "Starlight": watchSeries10StarlightImg },
  "watch-series-9": { "Starlight": watchSeries9StarlightImg, "Midnight": watchSeries9MidnightImg, "Silver": watchSeries9SilverImg, "Rosa": watchSeries9RosaImg },
  "watch-se": { "Black": watchSePretoImg, "Preto": watchSePretoImg, "Starlight": watchSeStarlightImg, "Silver": watchSeSilverImg },
  "macbook-pro-16": { "Silver": macbookPro16SilverImg, "Space Black": macbookPro16SpaceBlackImg },
  "macbook-air-15": { "Starlight": macbookAir15StarlightImg, "Space Gray": macbookAir15SpaceGrayImg, "Silver": macbookAir15SilverImg, "Midnight": macbookAir15MidnightImg },
  "macbook-air-13": { "Starlight": macbookAir13StarlightImg, "Space Gray": macbookAir13SpaceGrayImg, "Silver": macbookAir13SilverImg, "Midnight": macbookAir13MidnightImg },
  "macbook-air-m1": { "Gray": macbookAirM1GrayImg, "Gold": macbookAirM1GoldImg },
  "mac-mini-m2": { "Silver": macMiniM2SilverImg },
};

function imageGroup(product: Product): string {
  const id = product.id;
  if (id.startsWith("iphone-18-pro-max")) return "iphone-18-pro-max";
  if (id.startsWith("iphone-18-pro")) return "iphone-18-pro";
  if (id.startsWith("iphone-17-pro-max")) return "iphone-17-pro-max";
  if (id.startsWith("iphone-17-pro")) return "iphone-17-pro";
  if (id.startsWith("iphone-17")) return "iphone-17";
  if (id.startsWith("iphone-16")) return "iphone-16";
  if (id.startsWith("iphone-15")) return "iphone-15";
  if (id.startsWith("watch-ultra-2")) return "watch-ultra-2";
  if (id.startsWith("watch-series-10")) return "watch-series-10";
  if (id.startsWith("watch-series-9")) return "watch-series-9";
  if (id.startsWith("watch-se")) return "watch-se";
  if (id.startsWith("macbook-pro")) return "macbook-pro-16";
  if (id.startsWith("macbook-air-m1")) return "macbook-air-m1";
  if (id.includes("-15-")) return "macbook-air-15";
  if (id.startsWith("macbook-air")) return "macbook-air-13";
  return "mac-mini-m2";
}

function productImage(product: Product, colorName?: string): string {
  const images = PRODUCT_IMAGES[imageGroup(product)] ?? {};
  const firstColor = product.colors[0]?.name ?? "";
  return (
    (colorName ? images[colorName] : undefined) ??
    images[firstColor] ??
    Object.values(images)[0] ??
    ""
  );
}

function ProductPhoto({
  product,
  colorName,
  className,
}: {
  product: Product;
  colorName?: string;
  className?: string;
}) {
  return (
    <img
      src={productImage(product, colorName)}
      alt={
        colorName
          ? `Foto do ${product.name} na cor ${colorName}`
          : `Foto do ${product.name}`
      }
      loading="lazy"
      className={className}
    />
  );
}

/* ---------- small icons ---------- */

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const SearchIcon = () => (
  <svg {...iconProps}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
);
const HeartIcon = ({ filled }: { filled?: boolean }) => (
  <svg {...iconProps} fill={filled ? "currentColor" : "none"}>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);
const BagIcon = () => (
  <svg {...iconProps}><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
);
const ShieldIcon = ({ size = 20 }: { size?: number }) => (
  <svg {...iconProps} width={size} height={size}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>
);
const TruckIcon = () => (
  <svg {...iconProps}><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18h-5" /><path d="M15 8h4l3 5v4a1 1 0 0 1-1 1h-2" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg>
);
const CardIcon = () => (
  <svg {...iconProps}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>
);
const RefreshIcon = () => (
  <svg {...iconProps}><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></svg>
);
const XIcon = () => (
  <svg {...iconProps}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
);
const CheckIcon = () => (
  <svg {...iconProps}><path d="M20 6 9 17l-5-5" /></svg>
);
const ChevronDownIcon = () => (
  <svg {...iconProps}><path d="m6 9 6 6 6-6" /></svg>
);
const SpinnerIcon = () => (
  <svg {...iconProps} className="av-spinner"><path d="M21 12a9 9 0 1 1-6.2-8.56" /></svg>
);
const WhatsAppIcon = () => (
  <svg
    width="30"
    height="30"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
  </svg>
);

const WHATSAPP_LINK =
  "https://wa.me/551931951955?text=Ol%C3%A1!%20Vim%20pelo%20site%20AppleVerse%20e%20quero%20saber%20mais%20sobre%20um%20produto.";

const InstagramIcon = () => (
  <svg
    width="30"
    height="30"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const INSTAGRAM_LINK = "https://www.instagram.com/apple__verse";

const inputCls =
  "w-full rounded-2xl border border-[#d2d2d7] bg-white px-4 py-3 text-base outline-none transition placeholder:text-[#6e6e73] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent)]/10";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-[15px] font-semibold text-[var(--on-accent)] shadow-[0_8px_20px_rgba(122,31,51,0.22)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50";
const btnSoft =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#f5f5f7] px-5 py-2.5 text-[15px] font-semibold text-[var(--accent)] transition hover:bg-[#ececf0] disabled:opacity-50";

function formatCep(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/* ---------- coupon by payment method ----------
   APPLEVERSE10 is 10% OFF on Pix and 5% OFF on credit card; boleto,
   balance and other methods get no coupon discount. The customer
   picks the method in the bag/checkout BEFORE the payment is created
   and the server recalculates everything from that choice. */
const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  title: string;
  detail: string;
}> = [
  {
    id: "pix",
    title: "Pix",
    detail: `10% OFF com o cupom ${COUPON_CODE} · QR Code na confirmação do pedido`,
  },
  {
    id: "cartao",
    title: "Cartão de crédito em até 12x",
    detail: `5% OFF com o cupom ${COUPON_CODE} · condições e juros, se houver, são exibidos no pagamento`,
  },
  {
    id: "outros",
    title: "Boleto e outros meios",
    detail: "O cupom não vale nesta forma de pagamento",
  },
];

function PaymentMethodSelector({
  value,
  onChange,
  couponApplied,
  name,
}: {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  couponApplied: boolean;
  name: string;
}) {
  return (
    <fieldset className="mt-5">
      <legend className="font-semibold">Forma de pagamento</legend>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        10% OFF no Pix e 5% OFF no cartão com {COUPON_CODE}. Escolha a
        forma agora: o desconto e o total são calculados por ela.
      </p>
      <div className="mt-2 space-y-2">
        {PAYMENT_OPTIONS.map((o) => (
          <label
            key={o.id}
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 ${
              value === o.id
                ? "border-[var(--accent)] bg-[#faf0f2]"
                : "border-[var(--border)]"
            }`}
          >
            <input
              type="radio"
              name={name}
              aria-label={`Pagar com ${o.title}`}
              value={o.id}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
              className="h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              <strong>{o.title}</strong>
              <span className="block text-sm text-[var(--dim)]">
                {o.detail}
              </span>
            </span>
          </label>
        ))}
      </div>
      {couponApplied && value === "outros" && (
        <p
          role="alert"
          className="mt-2 rounded-xl bg-[#fdf3e7] px-4 py-3 text-sm font-medium leading-relaxed text-[#8a4b12]"
        >
          Atenção: o cupom {COUPON_CODE} não vale para boleto e outros
          meios, então o total está sem desconto. Para aproveitar o
          cupom, escolha Pix (10% OFF) ou cartão de crédito (5% OFF).
        </p>
      )}
    </fieldset>
  );
}

function isOrderPaid(order: Order): boolean {
  return !!order.paidAt;
}

function isPixExpired(order: Order): boolean {
  if (order.paymentMethod !== "pix" || isOrderPaid(order)) return false;
  if (
    order.paymentStatus === "cancelled" ||
    order.paymentStatus === "rejected" ||
    order.paymentStatus === "expired"
  ) {
    return true;
  }
  if (order.pixExpiresAt) {
    const expiry = new Date(order.pixExpiresAt).getTime();
    if (!Number.isNaN(expiry) && expiry <= Date.now()) return true;
  }
  return false;
}

/** "28/12/2026, 01:29" in the viewer's timezone. */
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Direct Pix charge on the confirmation page: QR image, copy-paste
 * code with copy button, amount and expiry. The page polls the order
 * until the payment is approved; an expired Pix offers regeneration
 * instead of showing a dead QR.
 */
function PixPaymentBlock({
  order,
  onRetry,
  retryPending,
}: {
  order: Order;
  onRetry: () => void;
  retryPending: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const expired = isPixExpired(order);
  const copyCode = async () => {
    if (!order.pixQrCode) return;
    try {
      await navigator.clipboard.writeText(order.pixQrCode);
      setCopied(true);
    } catch {
      /* clipboard blocked: select the code so it can be copied by hand */
      const el = document.getElementById(`pix-code-${order.code}`);
      if (el instanceof HTMLTextAreaElement) {
        el.focus();
        el.select();
      }
    }
  };
  if (expired) {
    return (
      <>
        <p className="mt-2 font-medium text-[var(--accent)]" role="alert">
          O QR Code Pix deste pedido expirou sem pagamento. Gere um novo
          QR Code para pagar {BRLCents(order.totalCents)} no Pix.
        </p>
        <button
          type="button"
          className={`${btnPrimary} mt-4 w-full`}
          disabled={retryPending}
          onClick={onRetry}
        >
          {retryPending ? (
            <>
              <SpinnerIcon /> Gerando novo QR Code…
            </>
          ) : (
            "Gerar novo QR Code Pix"
          )}
        </button>
      </>
    );
  }
  return (
    <div className="mt-3">
      <p className="leading-relaxed text-[var(--dim)]">
        Pague <strong className="price-num text-[var(--text)]">{BRLCents(order.totalCents)}</strong>{" "}
        no Pix pelo QR Code ou pelo código copia-e-cola abaixo, no app do
        seu banco. Esta página atualiza sozinha quando o pagamento for
        aprovado.
      </p>
      {order.pixQrCodeBase64 && (
        <img
          src={`data:image/png;base64,${order.pixQrCodeBase64}`}
          alt={`QR Code Pix para pagar o pedido ${order.code}`}
          className="mx-auto mt-4 h-56 w-56 rounded-2xl border border-[var(--border)] bg-white p-2"
        />
      )}
      {order.pixQrCode && (
        <>
          <label
            className="mt-4 block font-semibold"
            htmlFor={`pix-code-${order.code}`}
          >
            Código Pix copia-e-cola
          </label>
          <textarea
            id={`pix-code-${order.code}`}
            aria-label="Código Pix copia-e-cola"
            readOnly
            rows={3}
            value={order.pixQrCode}
            onFocus={(e) => e.target.select()}
            className="mt-1.5 w-full break-all rounded-2xl border border-[#d2d2d7] bg-[#fbfbfd] px-4 py-3 text-sm outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            className={`${btnPrimary} mt-3 w-full`}
            onClick={() => void copyCode()}
            aria-live="polite"
          >
            {copied ? "Código Pix copiado!" : "Copiar código Pix"}
          </button>
        </>
      )}
      {order.pixExpiresAt && (
        <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
          Este QR Code vale até{" "}
          <strong className="text-[var(--text)]">
            {formatDateTime(order.pixExpiresAt)}
          </strong>
          . Se expirar sem pagamento, volte a esta página para gerar um
          novo.
        </p>
      )}
      {order.pixTicketUrl && (
        <p className="mt-2 text-sm">
          <a
            href={order.pixTicketUrl}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
          >
            Abrir o pagamento Pix no Mercado Pago
          </a>
        </p>
      )}
    </div>
  );
}


/* ---------- transparent card checkout (Card Payment Brick) ----------
   The card form is Mercado Pago's official Card Payment Brick, loaded
   from their SDK and rendered inside our page: the customer never
   leaves the site, card data is tokenized by Mercado Pago in the
   browser and never passes through our server (only the token does,
   once, to create the charge for the saved order total). Installments
   up to 12x are shown by the Brick with installment value and total,
   including the customer's interest when there is any — we never
   promise interest-free installments. The 5% coupon is already in the
   order total the Brick receives. Balance/credit line are not
   offered here. When the public key is not configured yet, this block
   says card payment is temporarily unavailable and points to Pix (a
   new order) / WhatsApp — it never falls back silently to the
   redirected Checkout Pro. */

interface CardPaymentOutcome {
  status: string;
  statusDetail: string | null;
  paymentId: string | null;
  threeDsInfo: { externalResourceUrl: string; creq: string } | null;
}

interface MpBrickController {
  unmount?: () => void;
}
interface MpInstance {
  bricks: () => {
    create: (
      type: string,
      containerId: string,
      settings: unknown,
    ) => Promise<MpBrickController>;
  };
}
type MpConstructor = new (
  publicKey: string,
  options: { locale: string },
) => MpInstance;

let mpSdkPromise: Promise<MpConstructor> | null = null;

function loadMercadoPagoSdk(): Promise<MpConstructor> {
  if (!mpSdkPromise) {
    mpSdkPromise = new Promise<MpConstructor>((resolve, reject) => {
      const w = window as unknown as { MercadoPago?: MpConstructor };
      if (w.MercadoPago) {
        resolve(w.MercadoPago);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;
      script.onload = () => {
        if (w.MercadoPago) resolve(w.MercadoPago);
        else reject(new Error("SDK do Mercado Pago não carregou."));
      };
      script.onerror = () =>
        reject(new Error("SDK do Mercado Pago não carregou."));
      document.head.appendChild(script);
    });
    /* A failed load may succeed on a later visit to the block. */
    mpSdkPromise.catch(() => {
      mpSdkPromise = null;
    });
  }
  return mpSdkPromise;
}

const CARD_BLOCKING_STATUSES = [
  "approved",
  "authorized",
  "pending",
  "in_process",
  "pending_challenge",
  "in_mediation",
];

/** True while the confirmation page should keep polling this order. */
function isOrderAwaitingPayment(order: Order): boolean {
  if (order.status === "aguardando_link") return true;
  if (isOrderPaid(order)) return false;
  if (order.paymentMethod === "pix") return !isPixExpired(order);
  if (order.paymentMethod === "cartao") {
    return (
      !!order.paymentStatus &&
      CARD_BLOCKING_STATUSES.includes(order.paymentStatus)
    );
  }
  return false;
}

/** Clear pt-BR message for a rejected card, by Mercado Pago detail. */
function cardRejectionMessage(statusDetail: string | null): string {
  switch (statusDetail) {
    case "cc_rejected_insufficient_amount":
      return "O cartão não tem limite/saldo suficiente para este valor. Tente outro cartão ou fale com a gente no WhatsApp.";
    case "cc_rejected_bad_filled_card_number":
      return "Confira o número do cartão e tente novamente.";
    case "cc_rejected_bad_filled_date":
      return "Confira a data de validade do cartão e tente novamente.";
    case "cc_rejected_bad_filled_security_code":
      return "Confira o código de segurança do cartão e tente novamente.";
    case "cc_rejected_bad_filled_other":
      return "Confira os dados do cartão e tente novamente.";
    case "cc_rejected_call_for_authorize":
      return "O banco pediu autorização para esta compra. Autorize no app do banco e tente novamente, ou use outro cartão.";
    case "cc_rejected_card_disabled":
      return "Este cartão está desativado para compras online. Ative no banco ou tente outro cartão.";
    case "cc_rejected_invalid_installments":
      return "Este cartão não aceita o número de parcelas escolhido. Escolha outra opção de parcelamento.";
    case "cc_rejected_max_attempts":
      return "Muitas tentativas com este cartão. Aguarde um pouco ou tente outro cartão.";
    case "cc_rejected_duplicated_payment":
      return "Parece que este pagamento já foi feito. Confira a página de confirmação antes de tentar de novo.";
    case "cc_rejected_high_risk":
      return "O pagamento foi recusado por segurança. Tente outro cartão ou fale com a gente no WhatsApp.";
    case "cc_rejected_3ds_challenge":
    case "cc_rejected_3ds_mandatory":
      return "A confirmação de segurança do banco não foi concluída. Tente novamente e conclua a confirmação no app do banco.";
    default:
      return "O pagamento com cartão foi recusado. Confira os dados, tente outro cartão ou fale com a gente no WhatsApp.";
  }
}

function CardPaymentBlock({
  order,
  token,
  onSettled,
}: {
  order: Order;
  token?: string;
  onSettled?: () => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const brickContainerId = `av-card-brick-${uid}`;
  const statusContainerId = `av-card-status-${uid}`;
  /* undefined = still loading the key, null = not configured. */
  const [publicKey, setPublicKey] = useState<string | null | undefined>(
    undefined,
  );
  const [result, setResult] = useState<CardPaymentOutcome | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [brickReady, setBrickReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const readyRef = useRef(false);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      if (alive) setPublicKey((k) => (k === undefined ? null : k));
    }, 15000);
    api
      .getStore({})
      .then((data) => {
        if (alive) setPublicKey(data.mercadoPagoPublicKey ?? null);
      })
      .catch(() => {
        if (alive) setPublicKey(null);
      });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const existingBlocking =
    !result &&
    !!order.paymentId &&
    !!order.paymentStatus &&
    CARD_BLOCKING_STATUSES.includes(order.paymentStatus);
  const resultBlocking =
    !!result &&
    result.status !== "rejected" &&
    result.status !== "cancelled";
  const showBrick = !!publicKey && !existingBlocking && !resultBlocking;

  useEffect(() => {
    if (!showBrick || !publicKey) return;
    let cancelled = false;
    let controller: MpBrickController | null = null;
    setBrickReady(false);
    setLoadFailed(false);
    readyRef.current = false;
    document.getElementById(brickContainerId)?.replaceChildren();
    /* The Brick can fail silently (e.g. a blocked component script):
       create() neither resolves nor rejects and onError never fires.
       Never leave an eternal spinner — after 15s show the fallback. */
    const loadTimer = setTimeout(() => {
      if (!cancelled && !readyRef.current) setLoadFailed(true);
    }, 15000);
    void (async () => {
      try {
        const MercadoPago = await loadMercadoPagoSdk();
        if (cancelled) return;
        const mp = new MercadoPago(publicKey, { locale: "pt-BR" });
        controller = await mp.bricks().create(
          "cardPayment",
          brickContainerId,
          {
            initialization: {
              amount: order.totalCents / 100,
              payer: { email: order.customerEmail },
            },
            customization: {
              paymentMethods: {
                maxInstallments: 12,
                types: { excluded: ["debit_card"] },
              },
            },
            callbacks: {
              onReady: () => {
                readyRef.current = true;
                clearTimeout(loadTimer);
                if (!cancelled) {
                  setBrickReady(true);
                  setLoadFailed(false);
                }
              },
              onSubmit: async (formData: {
                token: string;
                installments: number;
                payment_method_id: string;
                issuer_id?: string | number;
                payer?: {
                  email?: string;
                  identification?: { type: string; number: string };
                };
              }) => {
                setErrorMsg("");
                let outcome: CardPaymentOutcome;
                try {
                  outcome = await api.payWithCard({
                    code: order.code,
                    token,
                    cardToken: formData.token,
                    paymentMethodId: formData.payment_method_id,
                    issuerId:
                      formData.issuer_id !== undefined &&
                      formData.issuer_id !== null &&
                      formData.issuer_id !== ""
                        ? String(formData.issuer_id)
                        : undefined,
                    installments: formData.installments,
                    identification: formData.payer?.identification,
                  });
                } catch (e) {
                  const message =
                    e instanceof Error
                      ? e.message
                      : "Não foi possível processar o cartão. Tente novamente.";
                  setErrorMsg(message);
                  throw new Error(message);
                }
                setResult(outcome);
                settledRef.current?.();
                if (
                  outcome.status === "rejected" ||
                  outcome.status === "cancelled"
                ) {
                  const message = cardRejectionMessage(outcome.statusDetail);
                  setErrorMsg(message);
                  /* Rejecting lets the Brick re-enable the form so the
                     customer can try another card. */
                  throw new Error(message);
                }
                return outcome;
              },
              onError: () => {
                if (!readyRef.current && !cancelled) setLoadFailed(true);
              },
            },
          },
        );
        if (cancelled) controller.unmount?.();
      } catch {
        if (!cancelled && !readyRef.current) setLoadFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(loadTimer);
      controller?.unmount?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBrick, publicKey, order.code, order.totalCents, token, attempt]);

  /* 3D Secure: render the official Status Screen Brick immediately
     when the issuer asks for the bank challenge. */
  const threeDs = result?.threeDsInfo ?? null;
  const challengePaymentId =
    result?.status === "pending_challenge" ? result.paymentId : null;
  useEffect(() => {
    if (!publicKey || !threeDs || !challengePaymentId) return;
    let cancelled = false;
    let controller: MpBrickController | null = null;
    void (async () => {
      try {
        const MercadoPago = await loadMercadoPagoSdk();
        if (cancelled) return;
        const mp = new MercadoPago(publicKey, { locale: "pt-BR" });
        const numericId = Number(challengePaymentId);
        controller = await mp.bricks().create(
          "statusScreen",
          statusContainerId,
          {
            initialization: {
              paymentId: Number.isFinite(numericId)
                ? numericId
                : challengePaymentId,
              additionalInfo: {
                externalResourceURL: threeDs.externalResourceUrl,
                creq: threeDs.creq,
              },
            },
            callbacks: {
              onReady: () => undefined,
              onError: () => {
                if (!cancelled) {
                  setErrorMsg(
                    "Não foi possível abrir a confirmação do banco. Esta página atualiza sozinha quando o banco responder; se demorar, fale com a gente no WhatsApp.",
                  );
                }
              },
            },
          },
        );
        if (cancelled) controller.unmount?.();
      } catch {
        if (!cancelled) {
          setErrorMsg(
            "Não foi possível abrir a confirmação do banco. Esta página atualiza sozinha quando o banco responder; se demorar, fale com a gente no WhatsApp.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      controller?.unmount?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey, threeDs, challengePaymentId]);

  const pendingMessage = (status: string | null): string =>
    status === "pending_challenge"
      ? "Seu banco pediu uma confirmação de segurança (3D Secure). Conclua a confirmação abaixo ou no app do banco — esta página atualiza sozinha."
      : status === "approved" || status === "authorized"
        ? "Pagamento com cartão aprovado! Estamos confirmando o pedido — esta página atualiza sozinha em alguns instantes."
        : "Pagamento com cartão em análise pelo Mercado Pago/banco. Não pague de novo: esta página atualiza sozinha quando houver resposta, e você também recebe a confirmação por e-mail.";

  return (
    <div className="mt-3">
      <p className="leading-relaxed text-[var(--dim)]">
        Pague{" "}
        <strong className="price-num text-[var(--text)]">
          {BRLCents(order.totalCents)}
        </strong>{" "}
        com cartão de crédito em até 12x aqui mesmo, sem sair do site. O
        formulário é do Mercado Pago e os dados do cartão não passam
        pela loja. As parcelas aparecem com valor e total — incluindo
        juros, se houver — antes de você confirmar.
        {order.discountCents > 0 &&
          " O desconto do cupom já está aplicado neste total."}
      </p>

      {publicKey === undefined && (
        <p
          role="status"
          className="mt-4 inline-flex items-center gap-2 font-medium text-[var(--dim)]"
        >
          <SpinnerIcon /> Carregando o formulário de cartão…
        </p>
      )}

      {publicKey === null && (
        <div
          role="alert"
          className="mt-4 rounded-2xl bg-[#fdf3e7] px-4 py-3 leading-relaxed text-[#8a4b12]"
        >
          <p className="font-semibold">
            O pagamento com cartão está temporariamente indisponível
            nesta página.
          </p>
          <p className="mt-1">
            Seu pedido {order.code} continua registrado. Você pode fazer
            um novo pedido pagando no Pix (com 10% OFF pelo cupom{" "}
            {COUPON_CODE}) ou falar com a gente no WhatsApp{" "}
            <a
              className="font-semibold underline-offset-4 hover:underline"
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
            >
              {COMPANY.whatsappDisplay}
            </a>{" "}
            para concluir a compra.
          </p>
        </div>
      )}

      {existingBlocking && (
        <p
          role="status"
          className="mt-4 rounded-2xl bg-[var(--ok)]/10 px-4 py-3 font-medium leading-relaxed text-[var(--text)]"
        >
          {pendingMessage(order.paymentStatus)}
        </p>
      )}

      {resultBlocking && result && (
        <p
          role="status"
          className="mt-4 rounded-2xl bg-[var(--ok)]/10 px-4 py-3 font-medium leading-relaxed text-[var(--text)]"
        >
          {pendingMessage(result.status)}
        </p>
      )}

      {challengePaymentId && threeDs && (
        <div
          id={statusContainerId}
          aria-label="Confirmação de segurança do banco"
          className="mt-4 w-full"
        />
      )}

      {!result &&
        !existingBlocking &&
        (order.paymentStatus === "rejected" ||
          order.paymentStatus === "cancelled") && (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-[#fdf3e7] px-4 py-3 font-medium leading-relaxed text-[#8a4b12]"
          >
            A última tentativa com cartão não foi aprovada. Confira os
            dados ou tente outro cartão abaixo.
          </p>
        )}

      {errorMsg && (
        <p
          role="alert"
          className="mt-4 rounded-2xl bg-[#fdf3e7] px-4 py-3 font-medium leading-relaxed text-[#8a4b12]"
        >
          {errorMsg}
        </p>
      )}

      {showBrick && loadFailed && !brickReady && (
        <div
          role="alert"
          className="mt-4 rounded-2xl bg-[#fdf3e7] px-4 py-3 leading-relaxed text-[#8a4b12]"
        >
          <p className="font-semibold">
            O formulário de cartão não carregou.
          </p>
          <p className="mt-1">
            Seu pedido {order.code} continua registrado e aguardando
            pagamento — nada foi cobrado. Tente carregar o formulário de
            novo ou fale com a gente no WhatsApp{" "}
            <a
              className="font-semibold underline-offset-4 hover:underline"
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
            >
              {COMPANY.whatsappDisplay}
            </a>{" "}
            para concluir a compra.
          </p>
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setLoadFailed(false);
              setAttempt((a) => a + 1);
            }}
            className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[var(--accent)] px-5 font-semibold text-white"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {showBrick && (
        <>
          {!brickReady && !errorMsg && !loadFailed && (
            <p
              role="status"
              className="mt-4 inline-flex items-center gap-2 font-medium text-[var(--dim)]"
            >
              <SpinnerIcon /> Carregando o formulário de cartão…
            </p>
          )}
          <div
            id={brickContainerId}
            aria-label="Formulário de pagamento com cartão de crédito"
            className="mt-4 w-full focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[var(--accent)]"
          />
        </>
      )}
    </div>
  );
}

/* ---------- identidade da empresa e páginas institucionais ----------
   Dados oficiais do MEI (aberto em 11/12/2026). A AppleVerse é o nome
   da loja online; quem vende é a empresa abaixo. Estes textos aparecem
   no rodapé de todas as páginas e nas seções institucionais ligadas a
   partir dele. */
const COMPANY = {
  legalName: "70.579.862 MATHEUS BAPTISTA FERREIRA",
  cnpj: "70.579.862/0001-04",
  address:
    "Rua Manuel Dias da Silva, 388 – Vila Industrial, Campinas/SP – CEP 13035-220",
  email: "contato@appleverse.com.br",
  whatsappDisplay: "(19) 3195-1955",
};

const LEGAL_LINKS: Array<[string, string]> = [
  ["quem-somos", "Quem somos"],
  ["trocas-e-devolucoes", "Trocas e devoluções"],
  ["termos-de-uso", "Termos de uso"],
  ["politica-de-privacidade", "Política de privacidade"],
];


/* Banner de cookies: Aceitar e Recusar com o mesmo destaque. Só aparece
   enquanto não há escolha guardada; as tags do Google só carregam após
   o aceite (loadGoogleTags). Recusar não muda nada na loja/checkout. */
function CookieBanner({
  consent,
  onChoice,
}: {
  consent: CookieConsent | null;
  onChoice: (choice: CookieConsent) => void;
}) {
  if (consent) return null;
  return (
    <div
      role="region"
      aria-label="Consentimento de cookies"
      className="fixed inset-x-0 bottom-0 z-[65] px-3 pb-safe sm:px-6"
    >
      <div className="mx-auto mb-3 flex max-w-4xl flex-col gap-3 rounded-[24px] bg-white/95 p-4 shadow-[0_16px_48px_rgba(0,0,0,0.18)] ring-1 ring-black/5 backdrop-blur sm:flex-row sm:items-center sm:p-5">
        <p className="flex-1 text-sm leading-relaxed text-[var(--dim)]">
          <strong className="text-[var(--text)]">Cookies:</strong> usamos
          cookies de análise e publicidade (Google Analytics, Google Ads e
          Google Avaliações do Consumidor) para entender visitas e medir
          anúncios. Eles só são ativados se você aceitar — recusar não muda
          nada na loja nem no checkout. Detalhes na{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href="/politica-de-privacidade"
          >
            Política de privacidade
          </a>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => onChoice("rejected")}
            className="inline-flex flex-1 items-center justify-center rounded-full border border-[#d2d2d7] bg-white px-6 py-2.5 text-[15px] font-semibold text-[var(--text)] transition hover:bg-[#f5f5f7] sm:flex-none"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => onChoice("accepted")}
            className={`${btnPrimary} flex-1 px-6 py-2.5 sm:flex-none`}
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}

function StoreFooter({ wide = false }: { wide?: boolean }) {
  const linkCls =
    "inline-block py-1 font-medium text-[var(--text)] underline-offset-4 hover:underline";
  return (
    <footer
      className={`mx-auto px-4 pb-28 pt-16 text-sm leading-relaxed text-[var(--dim)] ${
        wide ? "max-w-6xl" : "max-w-3xl"
      }`}
    >
      <div className="border-t border-[var(--border)] pt-8">
        <p className="text-base font-semibold text-[var(--text)]">
          Apple<span className="text-[var(--accent)]">Verse</span>
        </p>
        <div className="mt-4 grid gap-6 sm:grid-cols-3">
          <div>
            <h3 className="font-bold text-[var(--text)]">Empresa</h3>
            <p className="mt-2">
              {COMPANY.legalName}
              <br />
              CNPJ {COMPANY.cnpj}
              <br />
              {COMPANY.address}
            </p>
            <p className="mt-2">
              Loja exclusivamente online (e-commerce), com entregas para todo
              o Brasil. Não há loja física.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-[var(--text)]">Institucional</h3>
            <ul className="mt-1">
              {LEGAL_LINKS.map(([id, label]) => (
                <li key={id}>
                  <a className={linkCls} href={`/${id}`}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-[var(--text)]">Contato</h3>
            <p className="mt-2">
              E-mail:{" "}
              <a
                className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                href={`mailto:${COMPANY.email}`}
              >
                {COMPANY.email}
              </a>
              <br />
              WhatsApp:{" "}
              <a
                className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noreferrer"
              >
                {COMPANY.whatsappDisplay}
              </a>
              <br />
              Instagram:{" "}
              <a
                className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                href={INSTAGRAM_LINK}
                target="_blank"
                rel="noreferrer"
              >
                @apple__verse
              </a>
              <br />
              Atendimento das 8h às 18h · respondemos em até 5 dias
            </p>
          </div>
        </div>
        <p className="mt-6">
          <strong className="text-[var(--text)]">
            A AppleVerse é uma loja independente.
          </strong>{" "}
          Não temos vínculo, afiliação, patrocínio ou autorização da Apple
          Inc. e não somos uma loja oficial Apple. iPhone, Apple Watch e Mac
          são marcas registradas da Apple Inc., citadas aqui apenas para
          identificar os produtos vendidos.
        </p>
        <p className="mt-2">
          Pagamentos processados pelo Mercado Pago (Pix, cartão de crédito
          em até 12x ou boleto) — cupom {COUPON_CODE}: 10% OFF no Pix e 5%
          OFF no cartão. © {new Date().getFullYear()} {COMPANY.legalName} ·
          CNPJ {COMPANY.cnpj}.
        </p>
      </div>
    </footer>
  );
}

/* As seções institucionais são expansíveis, igual às Perguntas
   frequentes: o conteúdo só aparece quando a pessoa clica no título.
   Quem chega por um link (rodapé, Termos ou URL com #seção) já encontra
   a seção aberta. */
function openLegalSection(id: string) {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) el.open = true;
}

function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details id={id} className="group scroll-mt-44 py-6 sm:scroll-mt-28">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
          {title}
        </h2>
        <span
          aria-hidden="true"
          className="shrink-0 text-[var(--dim)] transition-transform group-open:rotate-180"
        >
          <ChevronDownIcon />
        </span>
      </summary>
      <div className="mt-3 max-w-3xl space-y-3 leading-relaxed text-[var(--dim)]">
        {children}
      </div>
    </details>
  );
}

const legalH3 = "pt-2 text-base font-bold text-[var(--text)]";
const legalUl = "list-disc space-y-1 pl-5";
const legalCode =
  "rounded-md bg-[#f5f5f7] px-1.5 py-0.5 text-[0.92em] [overflow-wrap:anywhere]";

function LegalSections() {
  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (LEGAL_LINKS.some(([legalId]) => legalId === id)) {
        openLegalSection(id);
      }
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);
  return (
    <section
      className="mx-auto max-w-6xl px-4 pt-16 sm:px-6"
      aria-label="Institucional"
    >
      <div className="divide-y divide-[var(--border)] av-card px-6 sm:px-8">
        <LegalSection id="quem-somos" title="Quem somos">
        <p>
          A <strong className="text-[var(--text)]">AppleVerse</strong> é uma
          loja online brasileira de produtos Apple — iPhone, Apple Watch e
          Mac — operada por{" "}
          <strong className="text-[var(--text)]">{COMPANY.legalName}</strong>,
          microempreendedor individual (MEI) inscrito no CNPJ{" "}
          <strong className="text-[var(--text)]">{COMPANY.cnpj}</strong>, com
          endereço cadastral em {COMPANY.address}.
        </p>
        <p>
          Atuamos exclusivamente por e-commerce, com vendas e entregas para
          todo o Brasil. Não temos loja física: todo o atendimento é feito
          pelos canais abaixo e os pedidos
          são enviados pelos Correios ou transportadora, conforme a opção de
          entrega escolhida no fechamento da compra. Também oferecemos
          retirada em Campinas/SP, escolhida no fechamento da compra com
          frete R$ 0: depois que o pagamento for aprovado, agendamos
          qualquer dia e horário com você pelo WhatsApp.
        </p>
        <ul className={legalUl}>
          <li>
            E-mail:{" "}
            <a
              className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              href={`mailto:${COMPANY.email}`}
            >
              {COMPANY.email}
            </a>
          </li>
          <li>
            WhatsApp:{" "}
            <a
              className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
            >
              {COMPANY.whatsappDisplay}
            </a>
          </li>
          <li>
            Instagram:{" "}
            <a
              className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              href={INSTAGRAM_LINK}
              target="_blank"
              rel="noreferrer"
            >
              @apple__verse
            </a>
          </li>
        </ul>
        <p>
          O atendimento pelos canais acima é das 8h às 18h e respondemos
          em até 5 dias.
        </p>
        <p>
          Os produtos vendidos são novos, lacrados e acompanhados de nota
          fiscal. O pagamento é processado pelo Mercado Pago: Pix por QR
          Code, cartão de crédito em até 12x no formulário dentro do
          próprio site ou boleto. Os dados do seu cartão não passam por
          esta loja, e as parcelas aparecem com valor e total, incluindo
          juros se houver, antes de você confirmar.
          Com o cupom {COUPON_CODE}, você tem 10% OFF pagando no Pix e 5%
          OFF no cartão de crédito; no boleto, no saldo e em outros meios o
          cupom não vale.
        </p>
        <p>
          <strong className="text-[var(--text)]">
            Somos uma loja independente:
          </strong>{" "}
          não temos vínculo, afiliação, patrocínio ou autorização da Apple
          Inc. e não somos uma loja oficial Apple. iPhone, Apple Watch e Mac
          são marcas registradas da Apple Inc.
        </p>
      </LegalSection>

      <LegalSection
        id="trocas-e-devolucoes"
        title="Política de troca e devolução"
      >
        <h3 className={legalH3}>Arrependimento — 7 dias corridos (CDC)</h3>
        <p>
          Conforme o artigo 49 do Código de Defesa do Consumidor, você pode
          desistir da compra em até{" "}
          <strong className="text-[var(--text)]">
            7 dias corridos contados do recebimento do produto
          </strong>
          , sem precisar justificar. Nesse caso, devolvemos o valor total
          pago, incluindo o frete da compra, e a postagem de retorno é por
          nossa conta — enviamos as instruções de envio ao confirmar a
          solicitação.
        </p>
        <p>
          Pedimos apenas que o produto volte com os acessórios e itens que
          acompanharam a compra. O exercício desse direito não está
          condicionado à abertura do produto, a sinais de uso, à embalagem
          ou à apresentação da nota fiscal.
        </p>
        <h3 className={legalH3}>Produto com defeito e garantia</h3>
        <p>Você conta com duas garantias, que valem ao mesmo tempo:</p>
        <ul className={legalUl}>
          <li>
            <strong className="text-[var(--text)]">
              Garantia legal de 90 dias
            </strong>
            , prevista no Código de Defesa do Consumidor para bem durável,
            contada do recebimento. Para acioná-la, fale com a loja pelos
            canais de atendimento abaixo, informando o código do pedido e
            descrevendo o defeito.
          </li>
          <li>
            <strong className="text-[var(--text)]">
              Garantia Apple de 1 ano
            </strong>
            , do fabricante, acionada pela assistência técnica autorizada
            ou pelo suporte da Apple, com a nota fiscal da compra. Se
            precisar, a loja orienta você sobre como acionar.
          </li>
        </ul>
        <p>
          Confirmado o defeito, a loja providencia a troca por outro
          produto igual (mesmo modelo e cor, conforme disponibilidade), o
          reparo ou a devolução do valor pago, e o custo do retorno do
          produto é por nossa conta — enviamos as instruções de postagem.
          Danos por mau uso, queda, contato com líquido ou reparo por
          terceiros não são cobertos pela garantia.
        </p>
        <h3 className={legalH3}>Como solicitar</h3>
        <p>
          Envie a solicitação pelo e-mail{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href={`mailto:${COMPANY.email}`}
          >
            {COMPANY.email}
          </a>{" "}
          ou pelo WhatsApp{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href={WHATSAPP_LINK}
            target="_blank"
            rel="noreferrer"
          >
            {COMPANY.whatsappDisplay}
          </a>
          , informando o código do pedido (formato AV-…), seu nome e o
          motivo (arrependimento ou defeito). O atendimento é das 8h às 18h
          e respondemos em até 5 dias, com as instruções de postagem; não
          envie o produto antes de receber essas instruções.
        </p>
        <h3 className={legalH3}>Prazos e estorno</h3>
        <p>
          Solicitamos o estorno{" "}
          <strong className="text-[var(--text)]">
            imediatamente após o recebimento e a conferência do produto
            devolvido
          </strong>
          , pelo mesmo meio de pagamento usado na compra, via Mercado Pago:
          no Pix, o valor volta para a conta de origem; no cartão de
          crédito, o estorno aparece na fatura conforme o prazo da
          operadora e do banco emissor; no boleto, o reembolso é feito por
          transferência para a conta indicada por você. O prazo para o
          crédito cair é o do Mercado Pago, do banco ou da operadora do
          cartão, conforme o meio de pagamento — avisamos você assim que o
          estorno for solicitado.
        </p>
      </LegalSection>

      <LegalSection id="termos-de-uso" title="Termos de uso">
        <p>
          Estes termos regem o uso da loja online AppleVerse, operada por{" "}
          {COMPANY.legalName}, CNPJ {COMPANY.cnpj}. Ao navegar e comprar
          neste site, você concorda com as condições abaixo.
        </p>
        <h3 className={legalH3}>Produtos, preços e disponibilidade</h3>
        <p>
          Os preços exibidos são em reais (BRL) e valem para compras feitas
          neste site. Preços, cores, configurações e disponibilidade podem
          mudar sem aviso prévio; o preço válido é o confirmado no fechamento
          do pedido. Se um produto ficar indisponível após o pagamento,
          avisamos você e devolvemos o valor integral pelo Mercado Pago.
          Cupons de desconto valem nas condições anunciadas na loja e não são
          cumulativos, salvo indicação em contrário. O cupom {COUPON_CODE}{" "}
          vale 10% OFF sobre o subtotal no pagamento via Pix e 5% OFF no
          cartão de crédito; ele não vale para boleto, saldo em conta ou
          outros meios de pagamento.
        </p>
        <h3 className={legalH3}>Pedidos e pagamento</h3>
        <p>
          Ao finalizar a compra, você escolhe a forma de pagamento (Pix,
          cartão de crédito em até 12x, ou boleto e outros meios) e recebe
          um código de pedido. No Pix, o pagamento é feito pelo QR Code ou
          código copia-e-cola exibidos na página de confirmação do pedido,
          com validade informada na própria página. No cartão de crédito,
          o pagamento é feito no formulário do Mercado Pago dentro da
          própria página de confirmação, sem sair do site; saldo em conta
          e linha de crédito do Mercado Pago não são oferecidos nessa
          forma. No boleto e outros meios, você recebe um link de
          pagamento do Mercado Pago. O desconto do cupom{" "}
          {COUPON_CODE} (10% OFF no Pix e 5% OFF no cartão de crédito) é
          aplicado conforme a forma escolhida e não vale para boleto, saldo
          em conta ou outros meios. O pedido é confirmado após a aprovação
          do pagamento pelo Mercado Pago. As parcelas do cartão aparecem
          com valor e total, incluindo juros se houver, antes da
          confirmação. Não coletamos nem armazenamos os dados do seu
          cartão.
          Confira os dados de entrega antes de confirmar: endereço incorreto
          ou incompleto pode atrasar ou impedir a entrega.
        </p>
        <h3 className={legalH3}>Entrega e retirada</h3>
        <p>
          Entregamos para todo o Brasil pelos Correios ou transportadora,
          nas opções (como PAC e SEDEX) exibidas a partir do seu CEP no
          fechamento da compra. O prazo total de entrega é de 7 a 10 dias
          úteis, contado da confirmação do pagamento e já incluindo até 3
          dias úteis de compra/preparação do produto mais o transporte; a
          estimativa exata varia conforme a opção escolhida e a região de
          destino. O frete, quando cobrado, aparece discriminado antes da
          confirmação do pedido.
        </p>
        <p>
          Também oferecemos retirada em Campinas/SP: escolha a opção
          "Retirada em Campinas (agendar pelo WhatsApp)" no fechamento da
          compra, com frete R$ 0 e sem precisar informar endereço de
          entrega. Depois que o pagamento for aprovado, agendamos qualquer
          dia e horário com você pelo WhatsApp ({COMPANY.whatsappDisplay}).
          O horário de atendimento (8h às 18h) vale para os canais de
          contato, não para a retirada agendada.
        </p>
        <h3 className={legalH3}>Trocas, devoluções e garantia</h3>
        <p>
          Valem as regras da nossa{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href="#trocas-e-devolucoes"
            onClick={() => openLegalSection("trocas-e-devolucoes")}
          >
            Política de troca e devolução
          </a>
          , incluindo o direito de arrependimento em 7 dias corridos do
          recebimento, sem precisar justificar (art. 49 do CDC), a
          garantia legal de 90 dias para bem durável, acionada com a loja,
          e a garantia Apple de 1 ano, acionada pela assistência
          autorizada ou pelo suporte da Apple com a nota fiscal.
        </p>
        <h3 className={legalH3}>Marcas e independência da loja</h3>
        <p>
          A AppleVerse é uma loja independente, sem vínculo, afiliação,
          patrocínio ou autorização da Apple Inc. iPhone, Apple Watch, Mac e
          demais marcas citadas pertencem aos seus respectivos titulares e
          são usadas apenas para identificar os produtos vendidos.
        </p>
        <h3 className={legalH3}>Uso do site</h3>
        <p>
          Você se compromete a fornecer informações verdadeiras ao comprar e
          a não usar o site para fins ilícitos ou que prejudiquem a loja ou
          terceiros. Podemos atualizar estes termos; a versão válida é a
          publicada nesta página no momento da compra.
        </p>
        <h3 className={legalH3}>Legislação aplicável</h3>
        <p>
          Estes termos são regidos pela legislação brasileira, incluindo o
          Código de Defesa do Consumidor. Dúvidas ou solicitações podem ser
          enviadas para {COMPANY.email} ou pelo WhatsApp{" "}
          {COMPANY.whatsappDisplay}; o atendimento é das 8h às 18h e
          respondemos em até 5 dias.
        </p>
      </LegalSection>

      <LegalSection
        id="politica-de-privacidade"
        title="Política de privacidade"
      >
        <p>
          Esta política explica como a AppleVerse — operada por{" "}
          {COMPANY.legalName}, CNPJ {COMPANY.cnpj}, controladora dos dados —
          trata os seus dados pessoais, conforme a Lei Geral de Proteção de
          Dados (LGPD, Lei nº 13.709/2018). Versão vigente desde 26 de
          dezembro de 2026.
        </p>
        <h3 className={legalH3}>Dados que coletamos</h3>
        <ul className={legalUl}>
          <li>
            Dados do pedido: nome, e-mail, telefone/WhatsApp, endereço de
            entrega, cidade e CEP, informados por você no fechamento da
            compra.
          </li>
          <li>
            Dados da compra: produtos, valores, código do pedido, forma de
            pagamento escolhida e status do pagamento retornado pelo
            Mercado Pago. Não coletamos nem armazenamos dados do seu
            cartão de crédito: o formulário de cartão dentro do site é do
            Mercado Pago, que tokeniza o cartão no seu navegador. O
            CPF/CNPJ que você informa nesse formulário é enviado ao
            Mercado Pago para processar o pagamento e não é guardado
            pela loja.
          </li>
          <li>
            Dados de atendimento: nome, telefone/WhatsApp, e-mail e o
            conteúdo das mensagens que você nos envia pelos canais de
            atendimento.
          </li>
          <li>
            Segurança e limite de tentativas: para evitar abuso na criação
            de pedidos e no envio de e-mails, processamos o endereço IP da
            conexão e o e-mail informado. Nos contadores desse limite
            guardamos apenas um hash (resumo criptográfico) do IP, do
            e-mail e do código do pedido — não os valores originais.
          </li>
          <li>
            Dados de navegação e cookies: informações técnicas e de uso do
            site, coletadas por cookies de análise e publicidade apenas
            com o seu consentimento (veja a seção de cookies e
            armazenamento local abaixo).
          </li>
        </ul>
        <h3 className={legalH3}>Finalidades e bases legais</h3>
        <ul className={legalUl}>
          <li>
            <strong className="text-[var(--text)]">
              Execução de contrato:
            </strong>{" "}
            processar o pedido e o pagamento, enviar os e-mails automáticos
            do pedido (confirmação e pagamento aprovado), entregar o
            produto, atender trocas, devoluções e suporte da compra.
          </li>
          <li>
            <strong className="text-[var(--text)]">
              Obrigação legal e fiscal:
            </strong>{" "}
            emitir nota fiscal, manter registros fiscais e contábeis e
            atender exigências de autoridades.
          </li>
          <li>
            <strong className="text-[var(--text)]">
              Legítimo interesse:
            </strong>{" "}
            segurança da loja, prevenção a fraudes e a abuso (incluindo o
            limite de tentativas de criação de pedidos e de envio de
            e-mails) e melhoria do atendimento, sempre respeitando os seus
            direitos.
          </li>
          <li>
            <strong className="text-[var(--text)]">Consentimento:</strong>{" "}
            cookies de análise e publicidade e a pesquisa das Avaliações
            do Consumidor do Google, somente após o seu aceite.
          </li>
        </ul>
        <p>Não vendemos seus dados pessoais.</p>
        <h3 className={legalH3}>Cookies e armazenamento local</h3>
        <p>
          Apenas com o seu aceite no banner de cookies usamos cookies de
          análise e publicidade de terceiros: o{" "}
          <strong className="text-[var(--text)]">Google Analytics</strong>{" "}
          (medição de visitas e uso do site), o{" "}
          <strong className="text-[var(--text)]">Google Ads</strong>{" "}
          (medição de conversões e publicidade), carregados pelo Google
          Tag Manager, e o{" "}
          <strong className="text-[var(--text)]">
            Google Avaliações do Consumidor
          </strong>{" "}
          (pesquisa de satisfação após a compra, exibida na confirmação do
          pedido). Na página de confirmação do pedido (/pedido/…), nenhuma
          tag de análise ou publicidade do Google carrega — nem Google
          Analytics, nem Tag Manager, nem Google Ads, sem exceção, mesmo
          com o seu aceite; inclusive a medição de conversão de compra
          aprovada do Google Ads não funciona ali. Com o seu aceite,
          apenas a pesquisa das Avaliações do Consumidor pode funcionar
          ali. Se
          você recusar, nenhuma dessas ferramentas é carregada e a loja e
          o checkout funcionam normalmente. A sua escolha fica guardada no
          seu navegador. Para revogar o consentimento, limpe os cookies e
          dados do navegador (o banner volta a aparecer) ou fale com a
          gente pelo canal de privacidade abaixo.
        </p>
        <p>
          Além dos cookies, a loja guarda algumas informações no
          armazenamento local do seu navegador (localStorage), que ficam
          só no seu aparelho e não são enviadas para a loja:
        </p>
        <ul className={legalUl}>
          <li>
            <code className={legalCode}>av-cart</code> — os itens da sua
            sacola.
          </li>
          <li>
            <code className={legalCode}>av-favs</code> — os produtos que
            você marcou como favoritos.
          </li>
          <li>
            <code className={legalCode}>av-order-credentials</code> — o
            código e o link pessoal de acesso dos pedidos feitos neste
            navegador, para você reabrir a confirmação em “Meus pedidos”.
          </li>
          <li>
            <code className={legalCode}>av-cookie-consent</code> — a sua
            escolha no banner de cookies (aceitar ou recusar).
          </li>
        </ul>
        <p>
          Essas informações ficam no navegador até você limpar os dados do
          site nas configurações do navegador. Ao limpar, a sacola, os
          favoritos e o acesso salvo aos pedidos neste navegador são
          apagados (o link pessoal enviado ao seu e-mail continua
          funcionando) e o banner de cookies volta a aparecer.
        </p>
        <h3 className={legalH3}>Com quem compartilhamos</h3>
        <p>
          Compartilhamos apenas o necessário com os provedores que
          viabilizam a compra e o funcionamento da loja:
        </p>
        <ul className={legalUl}>
          <li>
            <strong className="text-[var(--text)]">Vercel</strong> —
            hospedagem do site e das funções do servidor que processam os
            pedidos.
          </li>
          <li>
            <strong className="text-[var(--text)]">Neon</strong> — banco
            de dados onde ficam os pedidos e os contadores do limite de
            tentativas (só com hashes, como descrito acima).
          </li>
          <li>
            <strong className="text-[var(--text)]">Resend</strong> — envio
            dos e-mails automáticos do pedido; recebe seu nome, e-mail,
            itens, valores, código do pedido e o link pessoal de
            confirmação (e o link de pagamento, no boleto e outros
            meios).
          </li>
          <li>
            <strong className="text-[var(--text)]">Mercado Pago</strong> —
            processamento do pagamento; recebe o valor, a descrição dos
            itens, o código do pedido, o seu e-mail e, no cartão, o token
            do cartão e o CPF/CNPJ informados no formulário dele.
          </li>
          <li>
            <strong className="text-[var(--text)]">
              Correios ou transportadora
            </strong>{" "}
            — entrega do produto, com nome e endereço de entrega.
          </li>
          <li>
            <strong className="text-[var(--text)]">Google</strong> —
            Analytics, Ads, Avaliações do Consumidor e Tag Manager,
            somente com o seu consentimento, nos termos da seção de
            cookies acima.
          </li>
        </ul>
        <p>
          Cada provedor trata os dados conforme a própria política de
          privacidade.
        </p>
        <h3 className={legalH3}>Transferência internacional</h3>
        <p>
          A Vercel, a Neon, a Resend, o Google e o Mercado Pago podem
          processar e armazenar dados fora do Brasil, nos países onde
          mantêm sua infraestrutura, conforme as políticas deles e as
          salvaguardas previstas na LGPD.
        </p>
        <h3 className={legalH3}>Por quanto tempo guardamos</h3>
        <ul className={legalUl}>
          <li>
            Pedidos e notas fiscais: pelos prazos exigidos pela legislação
            fiscal e de defesa do consumidor.
          </li>
          <li>
            Atendimento (WhatsApp e e-mail): pelo tempo necessário para
            resolver a solicitação e cumprir obrigações legais.
          </li>
          <li>
            Contadores do limite de tentativas (hashes de IP, e-mail e
            código do pedido): por cerca de 48 horas, depois são apagados.
          </li>
          <li>
            Cookies, consentimento e armazenamento local: até expirarem,
            você revogar o aceite ou limpar os dados do navegador.
          </li>
        </ul>
        <p>
          Passados esses prazos, os dados são eliminados ou anonimizados,
          salvo quando a lei exigir a guarda por mais tempo.
        </p>
        <h3 className={legalH3}>Segurança e menores</h3>
        <p>
          Adotamos medidas técnicas e organizacionais razoáveis para
          proteger os dados contra acesso não autorizado, com acesso
          restrito às informações dos pedidos. O link de confirmação
          enviado ao seu e-mail é pessoal: quem tiver esse link acessa os
          dados do pedido, por isso não o compartilhe. A loja é destinada
          a pessoas maiores de 18 anos e capazes de contratar; não
          coletamos intencionalmente dados de menores — se isso acontecer,
          o responsável pode pedir a exclusão pelo canal abaixo.
        </p>
        <h3 className={legalH3}>Seus direitos (LGPD)</h3>
        <p>
          Você pode solicitar a confirmação do tratamento, o acesso, a
          correção, a anonimização, o bloqueio ou a eliminação de dados
          desnecessários ou excessivos, a portabilidade, a eliminação dos
          dados tratados com consentimento, informações sobre
          compartilhamentos e sobre a possibilidade de não consentir e
          suas consequências, a revogação do consentimento e a oposição a
          tratamento em descumprimento da LGPD, conforme o artigo 18 da
          LGPD. O canal de privacidade é o e-mail{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href={`mailto:${COMPANY.email}`}
          >
            {COMPANY.email}
          </a>
          ; o atendimento é das 8h às 18h e respondemos em até 5 dias.
        </p>
        <p>
          Podemos atualizar esta política; a versão válida é a publicada
          nesta página, com a data de vigência indicada no início.
        </p>
      </LegalSection>
      </div>
    </section>
  );
}

/* ---------- modal dialog accessibility (audit 2026-12-26, M4) ----------
   Bag, product detail and checkout are aria-modal dialogs: while one
   is open, Escape closes it, focus starts inside the panel, Tab /
   Shift+Tab cycle within it (never reaching the page behind), body
   scroll is locked, and focus returns to the element that opened it
   when it closes. Attach the returned ref to the dialog panel (with
   tabIndex={-1}); the backdrop button stays outside the panel. */
function useDialogA11y(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.focus({ preventScroll: true });
    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const els = focusables();
      const first = els[0];
      const last = els[els.length - 1];
      if (!first || !last) {
        e.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);
  return panelRef;
}

/* ---------- app ---------- */

interface OrderCredential {
  code: string;
  token: string;
}

export function App() {
  /* Audit M3: the old admin key must never persist in the browser.
     Price adjustment through the storefront is disabled (audit M4), so
     any legacy copy is removed on load and nothing reads or writes it. */
  useEffect(() => {
    try {
      localStorage.removeItem("av-admin-key");
    } catch { /* ignore */ }
  }, []);
  const [orderCredentials, setOrderCredentials] = useState<OrderCredential[]>(
    () => load("av-order-credentials", []),
  );
  useEffect(() => {
    try {
      localStorage.setItem(
        "av-order-credentials",
        JSON.stringify(orderCredentials),
      );
    } catch { /* ignore */ }
  }, [orderCredentials]);
  const [cookieConsent, setCookieConsent] =
    useState<CookieConsent | null>(() => readCookieConsent());
  useEffect(() => {
    if (cookieConsent === "accepted") loadGoogleTags();
  }, [cookieConsent]);
  const chooseCookieConsent = (choice: CookieConsent) => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    } catch { /* ignore */ }
    setCookieConsent(choice);
  };
  const [confirmationRoute, setConfirmationRoute] = useState(() =>
    parseConfirmationRoute(),
  );
  useEffect(() => {
    const onNav = () => setConfirmationRoute(parseConfirmationRoute());
    window.addEventListener("hashchange", onNav);
    window.addEventListener("popstate", onNav);
    return () => {
      window.removeEventListener("hashchange", onNav);
      window.removeEventListener("popstate", onNav);
    };
  }, []);
  /* Token from the e-mail link: parseConfirmationRoute already removed
     it from the address bar; save it with the other order credentials
     so this browser keeps access after a reload and the order shows
     up in "Meus pedidos". */
  useEffect(() => {
    const code = confirmationRoute?.code;
    const token = confirmationRoute?.token;
    if (!code || !token) return;
    setOrderCredentials((prev) =>
      prev.some((c) => c.code === code && c.token === token)
        ? prev
        : [{ code, token }, ...prev.filter((c) => c.code !== code)],
    );
  }, [confirmationRoute]);
  /* The order page is personal: keep it out of search indexes
     (the public store also sends X-Robots-Tag: noindex for
     /pedido/* via vercel.json) and drop the home canonical while
     it is shown. Restored when leaving the confirmation. */
  useEffect(() => {
    if (!confirmationRoute) return;
    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]',
    );
    const created = !meta;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    const robotsMeta = meta;
    const prevContent = robotsMeta.content;
    robotsMeta.content = "noindex, nofollow";
    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    const prevHref = canonical?.getAttribute("href") ?? null;
    canonical?.removeAttribute("href");
    return () => {
      if (created) robotsMeta.remove();
      else robotsMeta.content = prevContent;
      if (canonical && prevHref) canonical.setAttribute("href", prevHref);
    };
  }, [confirmationRoute]);
  /* Tags never load on the order route; once the customer leaves it
     (back to the store), load them if cookies were accepted. */
  useEffect(() => {
    if (!confirmationRoute && cookieConsent === "accepted") {
      loadGoogleTags();
    }
  }, [confirmationRoute, cookieConsent]);
  const goToConfirmation = (code: string) => {
    setOrderCode(code);
    if (parseConfirmationRoute()?.code === code) {
      setConfirmationRoute({ code, paymentApproved: false });
    } else {
      window.location.hash = `/pedido/${code}`;
    }
    window.scrollTo({ top: 0 });
  };
  const leaveConfirmation = () => {
    /* Back to the store: from a real /pedido/<code> URL (e-mail link or
       Mercado Pago return) go to the home URL, so the personal order
       URL does not stay in the address bar and the store tags can
       load again; from the in-app hash route just drop the hash. */
    const url = new URL(window.location.href);
    const target =
      /\/pedido\//.test(url.pathname) || url.searchParams.get("pedido")
        ? "/"
        : url.pathname + url.search;
    window.history.pushState(null, "", target);
    setConfirmationRoute(null);
  };
  const [confirmationOrder, setConfirmationOrder] = useState<Order | null>(
    null,
  );
  const [confirmationLoading, setConfirmationLoading] = useState(false);
  const [confirmationRetryPending, setConfirmationRetryPending] =
    useState(false);
  useEffect(() => {
    if (!confirmationRoute) {
      setConfirmationOrder(null);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const token =
      confirmationRoute.token ??
      orderCredentials.find((c) => c.code === confirmationRoute.code)?.token;
    const tick = async () => {
      try {
        const data = await api.getOrder({
          code: confirmationRoute.code,
          token,
          paymentId: confirmationRoute.paymentId,
        });
        if (!alive) return;
        setConfirmationOrder(data.order);
        setConfirmationLoading(false);
        /* Poll while the payment is being built and, for Pix/card,
           until it is approved (the server re-checks the stored
           payment on each read, so this flips to paid even without
           the webhook) or the Pix QR expires. */
        if (data.order && isOrderAwaitingPayment(data.order)) {
          timer = setTimeout(() => void tick(), 4000);
        }
      } catch {
        if (!alive) return;
        setConfirmationLoading(false);
      }
    };
    setConfirmationLoading(true);
    void tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmationRoute, orderCredentials]);
  useEffect(() => {
    if (confirmationOrder) triggerGoogleReviewsOptIn(confirmationOrder);
  }, [confirmationOrder, cookieConsent]);
  /* No Google Ads conversion fires here: /pedido/* never loads GA4,
     GTM or the Ads tag (no exception), so an approved purchase is
     intentionally not measured on this page. */
  const retryConfirmation = (code: string) => {
    void (async () => {
      setConfirmationRetryPending(true);
      try {
        const data = await api.retryCheckout({
          code,
          token:
            confirmationRoute?.token ??
            orderCredentials.find((c) => c.code === code)?.token,
        });
        setConfirmationOrder(data.order);
        void refreshOrders(orderCredentials);
      } catch (e) {
        showToast(
          e instanceof Error ? e.message : "Não foi possível tentar de novo.",
        );
      } finally {
        setConfirmationRetryPending(false);
      }
    })();
  };
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);

  const refreshOrders = async (creds: OrderCredential[]) => {
    try {
      const data = await api.listOrders({ limit: 20, credentials: creds });
      setOrders(data.orders);
    } catch {
      /* keep the last loaded list */
    } finally {
      setOrdersLoading(false);
    }
  };
  const refreshOrder = async (code: string, creds: OrderCredential[]) => {
    try {
      const data = await api.getOrder({
        code,
        token: creds.find((c) => c.code === code)?.token,
      });
      setCurrentOrder(data.order);
      return data.order;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    void refreshOrders(orderCredentials);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCredentials]);
  useEffect(() => {
    if (!orders.some(isOrderAwaitingPayment)) return;
    const t = setInterval(() => void refreshOrders(orderCredentials), 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, orderCredentials]);

  /* Catalog is the only price source (audit M4): no storefront price
     adjustment, so vitrine, static pages and feed never diverge. */
  const priceOf = (p: Product) => p.price;
  const unitFor = (p: Product, storage: string) => {
    const tier = p.storage.find(([label]) => label === storage);
    return priceOf(p) + (tier ? tier[1] : 0);
  };

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | "iphone" | "watch" | "mac">("all");
  const [gen, setGen] = useState<number | "all">("all");
  const [line, setLine] = useState("");
  const [sort, setSort] = useState("relevancia");
  const [favOnly, setFavOnly] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => load<string[]>("av-favs", []).filter((id) => productById(id)));
  const [cardColor, setCardColor] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<CartItem[]>(() =>
    load<CartItem[]>("av-cart", []).filter((i) => productById(i.productId)),
  );
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  /* Chosen before the payment is created; Pix is the default. The
     coupon discount, free-PAC threshold and total all follow it, and
     the server recalculates from the same choice. */
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [shipInfo, setShipInfo] = useState<ShipInfo | null>(null);
  const [shipChoiceId, setShipChoiceId] = useState<string>("pac");
  const [cepCalc, setCepCalc] = useState("");
  const [cepCalcError, setCepCalcError] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(() =>
    parseProductRoute(),
  );
  const [detailColor, setDetailColor] = useState(0);
  const [detailStorage, setDetailStorage] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [detailCep, setDetailCep] = useState("");
  const [detailShip, setDetailShip] = useState<ShipInfo | null>(null);
  const [detailShipError, setDetailShipError] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"form" | "paying">("form");
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    cep: "",
    address: "",
    city: "",
  });
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  };

  useEffect(() => {
    try {
      localStorage.setItem("av-cart", JSON.stringify(cart));
    } catch { /* ignore */ }
  }, [cart]);
  useEffect(() => {
    try {
      localStorage.setItem("av-favs", JSON.stringify(favs));
    } catch { /* ignore */ }
  }, [favs]);

  useEffect(() => {
    if (!orderCode) {
      setCurrentOrder(null);
      return;
    }
    let alive = true;
    void refreshOrder(orderCode, orderCredentials);
    const t = setInterval(async () => {
      const o = await refreshOrder(orderCode, orderCredentials);
      if (!alive || (o && !isOrderAwaitingPayment(o))) clearInterval(t);
    }, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCode, orderCredentials]);

  const [creatingOrder, setCreatingOrder] = useState(false);
  const createOrder = {
    isPending: creatingOrder,
    mutate: (args: CreateOrderArgs) => {
      void (async () => {
        setCreatingOrder(true);
        try {
          const data = await api.createOrder(args);
          trackOrderCreated(data.order);
          const creds = [
            { code: data.order.code, token: data.accessToken },
            ...orderCredentials.filter((c) => c.code !== data.order.code),
          ];
          setOrderCredentials(creds);
          setOrderCode(data.order.code);
          setCurrentOrder(data.order);
          setConfirmationOrder(data.order);
          setCheckoutOpen(false);
          goToConfirmation(data.order.code);
          setCart([]);
          setCoupon(null);
          setCouponInput("");
          void refreshOrders(creds);
        } catch (e) {
          setCheckoutError(
            e instanceof Error ? e.message : "Não foi possível criar o pedido.",
          );
        } finally {
          setCreatingOrder(false);
        }
      })();
    },
  };
  const [retryingCheckout, setRetryingCheckout] = useState(false);
  const retryCheckout = {
    isPending: retryingCheckout,
    mutate: (code: string) => {
      void (async () => {
        setRetryingCheckout(true);
        try {
          await api.retryCheckout({
            code,
            token: orderCredentials.find((c) => c.code === code)?.token,
          });
          void refreshOrders(orderCredentials);
          if (code === orderCode) void refreshOrder(code, orderCredentials);
        } catch (e) {
          showToast(
            e instanceof Error ? e.message : "Não foi possível tentar de novo.",
          );
        } finally {
          setRetryingCheckout(false);
        }
      })();
    },
  };
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartUnit = (item: CartItem) => {
    const p = productById(item.productId);
    return p ? unitFor(p, item.storage) : 0;
  };
  const subtotal = cart.reduce((s, i) => s + cartUnit(i) * i.qty, 0);
  /* Coupon by payment method: 10% Pix, 5% card, none on boleto/others
     (rounded to cents exactly like the server). */
  const discount = coupon
    ? Math.round(subtotal * couponRateFor(paymentMethod) * 100) / 100
    : 0;
  const isPickup = shipChoiceId === "retirada";
  const shipChoice = isPickup
    ? PICKUP_OPTION
    : (shipInfo?.opts.find((o) => o.id === shipChoiceId) ?? shipInfo?.opts[0]);
  const shipCost = shipChoice
    ? shippingCharge(shipChoice, subtotal - discount)
    : 0;
  const total = subtotal - discount + shipCost;

  /* Quantity caps mirrored from the server (audit 2026-12-26, M3):
     max 3 units per product and 5 units per order online. Returns
     how many units were actually added (0 when the cap is already
     reached) and explains the cap with the WhatsApp for bigger
     orders. The server re-validates with consolidated lines. */
  const addToCart = (
    p: Product,
    colorIdx: number,
    storageIdx: number,
    qty: number,
  ): number => {
    const color = p.colors[colorIdx] ?? p.colors[0];
    const tier = p.storage[storageIdx] ?? p.storage[0];
    if (!color || !tier) return 0;
    const productQty = cart
      .filter((i) => i.productId === p.id)
      .reduce((s, i) => s + i.qty, 0);
    const allowed = Math.min(
      qty,
      MAX_QTY_PER_PRODUCT - productQty,
      MAX_QTY_PER_ORDER - cartCount,
    );
    if (allowed <= 0) {
      showToast(
        qtyLimitError([...cart, { productId: p.id, qty: 1 }]) ??
          "Limite de quantidade atingido. Para um pedido maior, fale com a gente no WhatsApp (19) 3195-1955.",
      );
      return 0;
    }
    if (allowed < qty) {
      showToast(
        `Adicionamos ${allowed} unidade(s): o limite online é de ${MAX_QTY_PER_PRODUCT} por produto e ${MAX_QTY_PER_ORDER} por pedido. Para mais, WhatsApp (19) 3195-1955.`,
      );
    }
    setCart((prev) => {
      const found = prev.find(
        (i) =>
          i.productId === p.id && i.colorName === color.name && i.storage === tier[0],
      );
      if (found) {
        return prev.map((i) =>
          i === found ? { ...i, qty: i.qty + allowed } : i,
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          colorName: color.name,
          colorHex: color.hex,
          storage: tier[0],
          qty: allowed,
        },
      ];
    });
    return allowed;
  };

  const applyCep = (raw: string): ShipInfo | null => {
    const info = calcShipping(raw);
    if (info) {
      setShipInfo(info);
      /* Calculating a CEP never cancels a pickup choice. */
      setShipChoiceId((prev) =>
        prev === "retirada" ? prev : (info.opts[0]?.id ?? "pac"),
      );
    }
    return info;
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PRODUCTS.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        (p.category !== "iphone" || gen === "all" || p.gen === gen) &&
        (!line || p.line === line) &&
        (!favOnly || favs.includes(p.id)) &&
        (!q ||
          `${p.name} ${p.colors.map((c) => c.name).join(" ")} ${p.chip}`
            .toLowerCase()
            .includes(q)),
    );
    if (sort === "menor")
      return [...list].sort(
        (a, b) => (priceOf(a) || Infinity) - (priceOf(b) || Infinity),
      );
    if (sort === "maior") return [...list].sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === "novo")
      return [...list].sort((a, b) => b.gen - a.gen || priceOf(b) - priceOf(a));
    return list;
  }, [query, category, gen, line, favOnly, favs, sort]);

  const detail = detailId ? productById(detailId) : undefined;
  const openDetail = (p: Product) => {
    setDetailId(p.id);
    setDetailColor(cardColor[p.id] ?? 0);
    setDetailStorage(0);
    setDetailQty(1);
    setDetailShip(null);
    setDetailShipError("");
  };

  /* justAdded: "Comprar agora" adds to the bag and opens checkout in the
     same click, before the cart state update lands. */
  const openCheckout = (justAdded = false) => {
    if (!cart.length && !justAdded) {
      showToast("Sua sacola está vazia");
      return;
    }
    setCartOpen(false);
    setDetailId(null);
    setCheckoutStep("form");
    setCheckoutError("");
    if (shipInfo && !form.cep) setForm((f) => ({ ...f, cep: shipInfo.cep }));
    setCheckoutOpen(true);
  };

  const cartDialogRef = useDialogA11y(cartOpen, () => setCartOpen(false));
  const detailDialogRef = useDialogA11y(!!detail, () => setDetailId(null));
  const checkoutDialogRef = useDialogA11y(checkoutOpen, () =>
    setCheckoutOpen(false),
  );

  const submitCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError("");
    if (form.name.trim().length < 2) {
      setCheckoutError("Digite seu nome completo.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setCheckoutError("Digite um e-mail válido.");
      return;
    }
    if (form.phone.trim().length < 8) {
      setCheckoutError("Digite seu telefone/WhatsApp.");
      return;
    }
    const qtyError = qtyLimitError(cart);
    if (qtyError) {
      setCheckoutError(qtyError);
      return;
    }
    const items = cart.map((i) => ({
      productId: i.productId,
      color: i.colorName,
      storage: i.storage,
      qty: i.qty,
    }));
    if (isPickup) {
      /* Pickup: no delivery address — contact/identification data only.
         The server validates the option and charges R$ 0 freight. */
      createOrder.mutate({
        items,
        coupon: coupon ?? undefined,
        paymentMethod,
        shippingOptionId: "retirada",
        customer: { ...form, cep: "", address: "", city: "" },
      });
      return;
    }
    const info = shipInfo && shipInfo.cep === formatCep(form.cep)
      ? shipInfo
      : applyCep(form.cep);
    if (!info) {
      setCheckoutError("Digite um CEP válido com 8 números para calcular a entrega, ou escolha a retirada em Campinas.");
      return;
    }
    if (form.address.trim().length < 5) {
      setCheckoutError("Digite o endereço completo para a entrega.");
      return;
    }
    if (form.city.trim().length < 2) {
      setCheckoutError("Digite a cidade/UF para a entrega.");
      return;
    }
    const choice =
      info.opts.find((o) => o.id === shipChoiceId) ?? info.opts[0];
    if (!choice) {
      setCheckoutError("Escolha uma opção de entrega.");
      return;
    }
    createOrder.mutate({
      items,
      coupon: coupon ?? undefined,
      paymentMethod,
      shippingOptionId: choice.id,
      customer: { ...form, cep: info.cep },
    });
  };

  const heroProduct = productById("iphone-18-pro-max-256");

  /* ---------- home no estilo do exemplo 1 ----------
     Categorias, destaques e banners usam só produtos e preços reais do
     catálogo (preço só do catálogo, via priceOf). */
  const scrollToId = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const goToCategory = (c: "iphone" | "watch" | "mac") => {
    setCategory(c);
    setGen("all");
    setLine("");
    setFavOnly(false);
    scrollToId("catalogo");
  };
  const featured = [
    "iphone-18-pro-max-256",
    "iphone-17-pro-max-256",
    "iphone-17-256",
    "iphone-15-128",
    "watch-series-10-46",
    "watch-se-44-2gen",
    "macbook-air-m3-13-8-256",
    "mac-mini-m2-8-256",
  ]
    .map(productById)
    .filter((p): p is Product => !!p);
  const minPriceOf = (c: Product["category"]) =>
    Math.min(...PRODUCTS.filter((p) => p.category === c).map(priceOf));
  const categoryTiles: Array<{
    id: "iphone" | "watch" | "mac";
    label: string;
    productId: string;
    color: string;
  }> = [
    { id: "iphone", label: "iPhone", productId: "iphone-17-pro-max-256", color: "Laranja" },
    { id: "watch", label: "Apple Watch", productId: "watch-series-10-46", color: "Dourado" },
    { id: "mac", label: "Mac", productId: "macbook-air-m3-13-8-256", color: "Starlight" },
  ];
  const specOf = (p: Product) =>
    p.category === "watch"
      ? `Caixa de ${p.screen} · ${p.chip}`
      : p.category === "mac"
        ? `${p.screen} · Chip ${p.chip} · ${p.storage[0]?.[0] ?? ""}`
        : `Tela de ${p.screen} · Chip ${p.chip}`;

  /* ---------- order confirmation page (Google Customer Reviews) ----------
     Dedicated page on this same domain, shown after checkout and when
     arriving from the Mercado Pago back_url (/pedido/<code>). Loading
     this page with a real order fires the Google Customer Reviews
     opt-in (triggerGoogleReviewsOptIn) with that order's data. */
  if (confirmationRoute) {
    const order = confirmationOrder;
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
        <div className="border-b border-black/5 bg-white px-4 py-2.5 text-center text-[13px] font-medium tracking-wide text-[var(--accent)]">
          Confirmação do pedido · AppleVerse · {COMPANY.legalName} · CNPJ{" "}
          {COMPANY.cnpj}
        </div>
        <header className="border-b border-black/5 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <button
              type="button"
              onClick={leaveConfirmation}
              className="text-[22px] font-semibold tracking-tight"
              aria-label="Voltar para a loja AppleVerse"
            >
              Apple<span className="text-[var(--accent)]">Verse</span>
            </button>
            <button
              type="button"
              onClick={leaveConfirmation}
              className={btnSoft}
            >
              Voltar à loja
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-3xl px-4 py-10">
          {confirmationLoading ? (
            <p className="inline-flex items-center gap-2 font-medium text-[var(--dim)]">
              <SpinnerIcon /> Carregando a confirmação do pedido…
            </p>
          ) : !order ? (
            <div className="text-center">
              <h1 className="text-4xl font-semibold tracking-tight">
                Pedido não encontrado
              </h1>
              <p className="mx-auto mt-3 max-w-md leading-relaxed text-[var(--dim)]">
                Não encontramos o pedido{" "}
                <strong className="text-[var(--text)]">
                  {confirmationRoute.code}
                </strong>{" "}
                neste navegador. A confirmação abre com o link pessoal salvo
                na compra ou neste aparelho. Se você trocou de aparelho ou
                perdeu o link, fale com a loja pelo WhatsApp{" "}
                <a
                  className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                  href={WHATSAPP_LINK}
                  target="_blank"
                  rel="noreferrer"
                >
                  {COMPANY.whatsappDisplay}
                </a>{" "}
                ou pelo e-mail{" "}
                <a
                  className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                  href={`mailto:${COMPANY.email}`}
                >
                  {COMPANY.email}
                </a>
                , informando o código do pedido e o e-mail/telefone usados na
                compra, que localizamos seu pedido.
              </p>
              <button
                type="button"
                className={`${btnPrimary} mt-6`}
                onClick={leaveConfirmation}
              >
                Voltar à loja
              </button>
            </div>
          ) : (
            <>
              <div className="text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--ok)]/15 text-[var(--ok)]">
                  <CheckIcon />
                </span>
                <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
                  Pedido confirmado!
                </h1>
                <p className="mx-auto mt-3 max-w-lg leading-relaxed text-[var(--dim)]">
                  Obrigado, {order.customerName.split(" ")[0]}! Seu pedido{" "}
                  <strong className="text-[var(--text)]">{order.code}</strong>{" "}
                  foi registrado em{" "}
                  {new Date(order.createdAt).toLocaleString("pt-BR")}. Esta
                  página é a confirmação oficial do seu pedido na AppleVerse
                  —{" "}
                  {isOrderPaid(order)
                    ? "o pagamento já foi aprovado."
                    : order.paymentMethod === "pix"
                      ? "pague pelo QR Code Pix na seção abaixo."
                      : order.paymentMethod === "cartao" && !order.initPoint
                        ? "pague com cartão no formulário abaixo, sem sair do site."
                        : "o pagamento é concluído no Mercado Pago, na seção abaixo."}{" "}
                  Enviamos a confirmação para o seu e-mail. Guarde também o
                  código e o link do pedido usando os botões mais abaixo
                  nesta página.
                </p>
                <div className="mt-4 flex justify-center">
                  <OrderStatus order={order} />
                </div>
              </div>

              {/* payment */}
              <section
                aria-label="Pagamento"
                className="mt-8 av-card p-6 sm:p-8"
              >
                <h2 className="text-[22px] font-semibold tracking-tight">
                  Pagamento
                </h2>
                {isOrderPaid(order) ? (
                  <div className="mt-3 rounded-2xl bg-[var(--ok)]/10 px-4 py-3">
                    <p className="inline-flex items-center gap-2 font-semibold text-[var(--ok)]">
                      <CheckIcon /> Pagamento aprovado
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--dim)]">
                      Recebemos {BRLCents(order.totalCents)} via{" "}
                      {paymentMethodLabel(order.paymentMethod)}
                      {order.paidAt
                        ? ` em ${formatDateTime(order.paidAt)}`
                        : ""}
                      . Obrigado pela compra! O próximo passo é a
                      preparação do seu produto dentro do prazo abaixo.
                    </p>
                  </div>
                ) : order.status === "aguardando_link" ? (
                  <>
                    <p className="mt-3 inline-flex items-center gap-2 font-medium text-[var(--dim)]">
                      <SpinnerIcon />{" "}
                      {order.paymentMethod === "pix"
                        ? "Gerando seu QR Code Pix…"
                        : order.paymentMethod === "cartao"
                          ? "Preparando o pagamento com cartão…"
                          : "Gerando seu link de pagamento do Mercado Pago…"}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                      Isso leva alguns instantes e esta página atualiza
                      sozinha. O pagamento também fica salvo em Meus
                      pedidos.
                    </p>
                  </>
                ) : order.status === "link_pronto" &&
                  order.paymentMethod === "pix" ? (
                  <PixPaymentBlock
                    order={order}
                    onRetry={() => retryConfirmation(order.code)}
                    retryPending={confirmationRetryPending}
                  />
                ) : order.status === "link_pronto" &&
                  order.paymentMethod === "cartao" &&
                  !order.initPoint ? (
                  <CardPaymentBlock
                    order={order}
                    token={
                      confirmationRoute.token ??
                      orderCredentials.find((c) => c.code === order.code)
                        ?.token
                    }
                    onSettled={() => {
                      void api
                        .getOrder({
                          code: order.code,
                          token:
                            confirmationRoute.token ??
                            orderCredentials.find((c) => c.code === order.code)
                              ?.token,
                        })
                        .then((data) => {
                          if (data.order) setConfirmationOrder(data.order);
                        })
                        .catch(() => undefined);
                      void refreshOrders(orderCredentials);
                    }}
                  />
                ) : order.status === "link_pronto" && order.initPoint ? (
                  <>
                    <p className="mt-2 leading-relaxed text-[var(--dim)]">
                      {order.paymentMethod === "cartao" ? (
                        <>
                          Seu link de pagamento já foi gerado. Pague com
                          cartão de crédito em até 12x no ambiente seguro
                          do Mercado Pago. As condições do parcelamento,
                          incluindo juros se houver, são exibidas no
                          pagamento.
                        </>
                      ) : order.paymentMethod === "outros" ? (
                        <>
                          Seu link está pronto. Pague com boleto e outros
                          meios no ambiente seguro do Mercado Pago. O
                          cupom {COUPON_CODE} não vale nesta forma de
                          pagamento, por isso o total está sem desconto do
                          cupom.
                        </>
                      ) : (
                        <>
                          Seu link está pronto. Pague no ambiente seguro
                          do Mercado Pago. As condições do parcelamento no
                          cartão, incluindo juros se houver, são exibidas
                          no pagamento.
                        </>
                      )}
                    </p>
                    <a
                      href={order.initPoint}
                      target="_blank"
                      rel="noreferrer"
                      className={`${btnPrimary} mt-4 w-full text-lg`}
                    >
                      {order.paymentMethod === "cartao"
                        ? `Pagar ${BRLCents(order.totalCents)} com cartão pelo link já gerado`
                        : `Pagar ${BRLCents(order.totalCents)} no Mercado Pago`}
                    </a>
                  </>
                ) : order.status === "falhou" ? (
                  <>
                    <p className="mt-2 font-medium text-[var(--accent)]" role="alert">
                      {order.error ??
                        (order.paymentMethod === "pix"
                          ? "Não foi possível gerar o QR Code Pix."
                          : order.paymentMethod === "cartao"
                            ? "Não foi possível preparar o pagamento com cartão."
                            : "Não foi possível gerar o link de pagamento.")}
                    </p>
                    <button
                      type="button"
                      className={`${btnPrimary} mt-4 w-full`}
                      disabled={confirmationRetryPending}
                      onClick={() => retryConfirmation(order.code)}
                    >
                      {confirmationRetryPending ? (
                        <>
                          <SpinnerIcon /> Tentando de novo…
                        </>
                      ) : order.paymentMethod === "pix" ? (
                        "Gerar QR Code Pix novamente"
                      ) : order.paymentMethod === "cartao" ? (
                        "Preparar pagamento com cartão"
                      ) : (
                        "Gerar link novamente"
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 font-medium text-[var(--accent)]" role="alert">
                      O pagamento deste pedido ainda não está pronto.
                      Tente novamente ou fale com a gente no WhatsApp{" "}
                      {COMPANY.whatsappDisplay}.
                    </p>
                    <button
                      type="button"
                      className={`${btnPrimary} mt-4 w-full`}
                      disabled={confirmationRetryPending}
                      onClick={() => retryConfirmation(order.code)}
                    >
                      {confirmationRetryPending ? (
                        <>
                          <SpinnerIcon /> Tentando de novo…
                        </>
                      ) : (
                        "Tentar de novo"
                      )}
                    </button>
                  </>
                )}
              </section>

              {/* order summary */}
              <section
                aria-label="Resumo do pedido"
                className="mt-4 av-card p-6 sm:p-8"
              >
                <h2 className="text-[22px] font-semibold tracking-tight">
                  Resumo do pedido {order.code}
                </h2>
                <ul className="mt-4 divide-y divide-[var(--border)]">
                  {order.items.map((i) => {
                    const p = productById(i.productId);
                    return (
                      <li
                        key={`${i.productId}-${i.color}-${i.storage}`}
                        className="flex items-center gap-3 py-3"
                      >
                        {p && (
                          <ProductPhoto
                            product={p}
                            colorName={i.color}
                            className="h-16 w-14 shrink-0 rounded-2xl bg-[#fbfbfd] object-contain p-1.5"
                          />
                        )}
                        <span className="flex-1">
                          <strong>
                            {i.qty}x {i.name}
                          </strong>
                          <span className="block text-sm text-[var(--dim)]">
                            {i.color} · {i.storage}
                          </span>
                        </span>
                        <b className="price-num">
                          {BRLCents(i.unitCents * i.qty)}
                        </b>
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-4 space-y-1.5 border-t border-[var(--border)] pt-4">
                  <div className="flex justify-between">
                    <dt>Subtotal</dt>
                    <dd className="price-num">{BRLCents(order.subtotalCents)}</dd>
                  </div>
                  {order.discountCents > 0 && (
                    <div className="flex justify-between text-[var(--ok)]">
                      <dt>{couponDiscountLabel(order.paymentMethod)}</dt>
                      <dd className="price-num">
                        −{BRLCents(order.discountCents)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt>Frete</dt>
                    <dd className="price-num">
                      {isPickupShippingLabel(order.shippingLabel)
                        ? "R$ 0 (retirada)"
                        : order.shippingCents
                          ? BRLCents(order.shippingCents)
                          : "Grátis"}
                    </dd>
                  </div>
                  <div className="flex justify-between text-lg font-semibold">
                    <dt>Total</dt>
                    <dd className="price-num">{BRLCents(order.totalCents)}</dd>
                  </div>
                </dl>
                <dl className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 text-sm leading-relaxed">
                  {isPickupShippingLabel(order.shippingLabel) ? (
                    <>
                      <div>
                        <dt className="font-semibold">Retirada</dt>
                        <dd className="text-[var(--dim)]">
                          {order.shippingLabel} · {order.city}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold">
                          Agendamento da retirada
                        </dt>
                        <dd className="text-[var(--dim)]">
                          Depois que o pagamento for aprovado, agendamos o
                          dia e o horário da retirada em Campinas pelo
                          WhatsApp{" "}
                          <a
                            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                            href={WHATSAPP_LINK}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {COMPANY.whatsappDisplay}
                          </a>
                          . Se você já pagou, pode chamar a gente por lá
                          informando o código {order.code}.
                        </dd>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <dt className="font-semibold">Entrega</dt>
                        <dd className="text-[var(--dim)]">
                          {order.shippingLabel} · {order.city} · CEP{" "}
                          {order.cep}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold">Entrega estimada</dt>
                        <dd className="text-[var(--dim)]">
                          até {formatDeliveryDate(order.estimatedDeliveryDate)}
                          <span className="block">
                            Prazo total de 7 a 10 dias úteis após a
                            confirmação do pagamento, já incluindo até 3 dias
                            úteis de compra/preparação do produto mais o
                            transporte.
                          </span>
                        </dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt className="font-semibold">Forma de pagamento</dt>
                    <dd className="text-[var(--dim)]">
                      {order.paymentMethod === "pix"
                        ? "Pix"
                        : order.paymentMethod === "cartao"
                          ? "Cartão de crédito em até 12x"
                          : order.paymentMethod === "outros"
                            ? "Boleto e outros meios (sem desconto do cupom)"
                            : "Mercado Pago"}
                      {" · "}
                      {isOrderPaid(order)
                        ? "pagamento aprovado"
                        : "aguardando pagamento"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">E-mail informado</dt>
                    <dd className="text-[var(--dim)]">{order.customerEmail}</dd>
                  </div>
                </dl>
              </section>

              <SaveConfirmation
                order={order}
                token={
                  confirmationRoute.token ??
                  orderCredentials.find((c) => c.code === order.code)?.token
                }
              />

              {/* Google Customer Reviews note */}
              <section
                aria-label="Avaliações do Consumidor do Google"
                className="mt-4 av-card p-6 sm:p-8"
              >
                <h2 className="text-[22px] font-semibold tracking-tight">
                  Avalie sua compra
                </h2>
                <p className="mt-2 leading-relaxed text-[var(--dim)]">
                  A AppleVerse participa das{" "}
                  <strong className="text-[var(--text)]">
                    Avaliações do Consumidor do Google
                  </strong>
                  . Se você aceitou participar no aviso do Google exibido
                  nesta página, o Google envia uma pesquisa rápida para{" "}
                  <strong className="text-[var(--text)]">
                    {order.customerEmail}
                  </strong>{" "}
                  depois da data estimada (
                  {formatDeliveryDate(order.estimatedDeliveryDate)}). Sua
                  avaliação ajuda outros clientes e a loja.
                </p>
              </section>

              <div className="mt-8 flex flex-wrap justify-center gap-3 pb-safe">
                <button
                  type="button"
                  className={btnPrimary}
                  onClick={leaveConfirmation}
                >
                  Continuar comprando
                </button>
                <button
                  type="button"
                  className={btnSoft}
                  onClick={() => {
                    leaveConfirmation();
                    setTimeout(
                      () =>
                        document
                          .getElementById("pedidos")
                          ?.scrollIntoView({ behavior: "smooth" }),
                      60,
                    );
                  }}
                >
                  Ver meus pedidos
                </button>
              </div>
            </>
          )}
        </main>

        <StoreFooter />
        <CookieBanner consent={cookieConsent} onChoice={chooseCookieConsent} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <div className="border-b border-black/5 bg-[#faf0f2] px-4 py-2 text-center text-[13px] font-medium tracking-wide text-[var(--accent)]">
        <span className="font-semibold">10% OFF no Pix e 5% OFF no cartão</span> com {COUPON_CODE} · PAC grátis a partir de {BRL(FREE_PAC_THRESHOLD)} ·
        Pagamento pelo Mercado Pago
      </div>
      <div className="border-b border-black/5 bg-white px-4 py-1.5 text-center text-xs leading-relaxed text-[var(--dim)]">
        {COMPANY.legalName} · CNPJ {COMPANY.cnpj} ·{" "}
        <a
          className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
          href={`mailto:${COMPANY.email}`}
        >
          {COMPANY.email}
        </a>{" "}
        · WhatsApp {COMPANY.whatsappDisplay}
      </div>

      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
          <a href="#inicio" aria-label="AppleVerse — voltar ao início" className="flex shrink-0 items-center gap-2 text-[22px] font-semibold tracking-tight">
            <img src={logoAppleVerseImg} alt="" className="h-9 w-auto sm:h-10" />
            <span>
              Apple<span className="text-[var(--accent)]">Verse</span>
            </span>
          </a>
          <nav className="order-3 flex w-full justify-center gap-0.5 text-[15px] font-medium text-[var(--dim)] lg:order-none lg:mx-auto lg:w-auto" aria-label="Navegação da loja">
            {(
              [
                ["iphone", "iPhone"],
                ["watch", "Apple Watch"],
                ["mac", "Mac"],
              ] as const
            ).map(([c, label]) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => goToCategory(c)}
                className={`rounded-full px-3 py-2 transition hover:text-[var(--text)] ${category === c ? "text-[var(--accent)]" : ""}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => scrollToId("ofertas")}
              className="rounded-full px-3 py-2 font-semibold text-[var(--accent2-strong)] transition hover:text-[var(--accent)]"
            >
              Ofertas
            </button>
          </nav>
          <div className="relative order-4 w-full lg:order-none lg:w-52 lg:flex-none xl:w-64">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50">
              <SearchIcon />
            </span>
            <input
              aria-label="Buscar iPhone, Apple Watch, Mac, cor ou chip"
              placeholder="Buscar iPhone, Apple Watch, Mac, cor…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-full border border-transparent bg-[#f5f5f7] py-2.5 pl-10 pr-4 text-[15px] outline-none transition placeholder:text-[#6e6e73] focus:border-[var(--accent)]/30 focus:bg-white"
            />
          </div>
          <button
            type="button"
            aria-label="Ver favoritos"
            aria-pressed={favOnly}
            onClick={() => {
              setFavOnly((v) => !v);
              document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
            }}
            className={`relative rounded-full p-2.5 transition hover:bg-[#f5f5f7] ${favOnly ? "text-[var(--accent)]" : ""}`}
          >
            <HeartIcon filled={favOnly} />
          </button>
          <button
            type="button"
            aria-label={`Abrir sacola, ${cartCount} itens`}
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-4 py-2.5 text-[15px] font-semibold transition hover:bg-[#ececf0]"
          >
            <BagIcon /> Sacola
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--accent2-strong)] px-1 text-xs font-semibold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* banner / hero — destaque do exemplo 1: texto à esquerda,
          foto grande à direita, benefícios discretos embaixo */}
      <section id="inicio" className="overflow-hidden bg-[#f5f5f7]">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-12 sm:px-6 lg:pb-12 lg:pt-16">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            <div>
              <span className="inline-flex items-center rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-[var(--on-accent)]">
                Novo
              </span>
              <h1 className="mt-5 text-5xl font-light leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
                iPhone 18{" "}
                <span className="font-semibold text-[var(--accent)]">
                  Pro Max
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--dim)] sm:text-xl">
                Tela de 6,9 polegadas, chip A20 Pro e 256 GB — lacrado, com
                nota fiscal e garantia Apple, nas cores disponíveis.
              </p>
              {heroProduct && (
                <div className="mt-7">
                  <p className="text-sm font-medium text-[var(--dim)]">
                    A partir de
                  </p>
                  <p className="price-num mt-1 bg-gradient-to-r from-[#7a1f33] to-[#c95f22] bg-clip-text text-4xl font-semibold tracking-tight text-transparent sm:text-5xl">
                    {BRL(priceOf(heroProduct))}
                  </p>
                  <p className="price-num mt-2 text-[15px] font-semibold text-[var(--ok)]">
                    {BRL(priceOf(heroProduct) * (1 - COUPON_PIX_RATE))} no
                    Pix com o cupom {COUPON_CODE} (10% OFF)
                  </p>
                  <p className="mt-1 text-[15px] text-[var(--dim)]">
                    ou 5% OFF no cartão de crédito em até 12x com o mesmo
                    cupom
                  </p>
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    Parcelas e juros, se houver, são exibidos no formulário de cartão.
                  </p>
                </div>
              )}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button
                  type="button"
                  onClick={() => heroProduct && openDetail(heroProduct)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7a1f33] to-[#a84a1a] px-8 py-3.5 text-base font-semibold text-white shadow-[0_10px_24px_rgba(122,31,51,0.25)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  Comprar agora
                </button>
                <a
                  href="#catalogo"
                  className="inline-flex items-center gap-1 px-1 py-3 text-[17px] font-medium text-[var(--accent)] hover:underline"
                >
                  Ver todo o catálogo <span aria-hidden="true">›</span>
                </a>
              </div>
            </div>
            <img
              src={iphone18ProMaxBordoImg}
              alt="Foto do iPhone 18 Pro Max na cor bordô, visto de trás e de frente"
              className="mx-auto w-full max-w-sm rounded-[2rem] mix-blend-multiply sm:max-w-md lg:max-w-lg"
            />
          </div>
          <ul
            className="mt-12 grid grid-cols-1 gap-4 border-t border-black/5 pt-6 text-sm text-[var(--dim)] sm:grid-cols-3"
            aria-label="Vantagens da compra"
          >
            <li className="flex items-center gap-2.5">
              <span className="shrink-0 text-[var(--accent)]">
                <TruckIcon />
              </span>
              PAC grátis a partir de {BRL(FREE_PAC_THRESHOLD)}
            </li>
            <li className="flex items-center gap-2.5">
              <span className="shrink-0 text-[var(--accent)]">
                <CardIcon />
              </span>
              10% OFF no Pix e 5% OFF no cartão com {COUPON_CODE} · até 12x no cartão aqui no site (parcelas exibidas no formulário)
            </li>
            <li className="flex items-center gap-2.5">
              <span className="shrink-0 text-[var(--accent)]">
                <ShieldIcon />
              </span>
              Lacrado, com nota fiscal e garantia Apple
            </li>
          </ul>
        </div>
      </section>

      {/* categorias — fileira com foto e nome, como no exemplo 1 */}
      <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6" aria-label="Categorias da loja">
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {categoryTiles.map((t) => {
            const p = productById(t.productId);
            if (!p) return null;
            const count = PRODUCTS.filter((x) => x.category === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => goToCategory(t.id)}
                aria-label={`Ver ${t.label} no catálogo`}
                className="av-card av-card-hover flex flex-col items-center px-3 py-5 text-center sm:py-7"
              >
                <ProductPhoto
                  product={p}
                  colorName={t.color}
                  className="h-20 w-full object-contain sm:h-32"
                />
                <span className="mt-3 text-[15px] font-semibold tracking-tight sm:text-lg">
                  {t.label}
                </span>
                <span className="text-xs text-[var(--dim)] sm:text-sm">
                  {count} modelos
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* destaques / ofertas — produtos reais, preços reais */}
      <section id="ofertas" className="mx-auto max-w-6xl scroll-mt-52 px-4 pt-16 sm:px-6 lg:scroll-mt-28">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Destaques
            </h2>
            <p className="mt-2 text-lg text-[var(--dim)]">
              Os modelos em evidência da loja — 10% OFF no Pix e 5% OFF no
              cartão com o cupom {COUPON_CODE}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCategory("all");
              setGen("all");
              setLine("");
              setFavOnly(false);
              scrollToId("catalogo");
            }}
            className="px-1 py-2 text-[17px] font-medium text-[var(--accent)] hover:underline"
          >
            Ver todo o catálogo <span aria-hidden="true">›</span>
          </button>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => {
            const ci = cardColor[p.id] ?? 0;
            const color = p.colors[ci] ?? p.colors[0];
            const price = priceOf(p);
            if (!color) return null;
            return (
              <article key={p.id} className="av-card av-card-hover relative flex flex-col p-5">
                {p.badge && (
                  <span className="absolute left-4 top-4 z-10 rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[var(--on-accent)]">
                    {p.badge === "Lançamento" ? "Novo" : p.badge}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Ver detalhes do ${p.name}`}
                  onClick={() => openDetail(p)}
                  className="block w-full"
                >
                  <ProductPhoto
                    product={p}
                    colorName={color.name}
                    className="h-44 w-full rounded-3xl bg-[#fbfbfd] object-contain p-3"
                  />
                </button>
                <h3 className="mt-4 text-[17px] font-semibold tracking-tight">
                  {p.name}
                </h3>
                <p className="text-sm text-[var(--dim)]">{specOf(p)}</p>
                <div className="-ml-2 mt-1 flex flex-wrap" role="group" aria-label={`Cores do ${p.name} em destaque`}>
                  {p.colors.map((c, i) => (
                    <button
                      key={c.name}
                      type="button"
                      aria-label={`Cor ${c.name} do ${p.name} em destaque`}
                      aria-pressed={i === ci}
                      title={c.name}
                      onClick={() => setCardColor((prev) => ({ ...prev, [p.id]: i }))}
                      className="grid h-11 w-11 place-items-center rounded-full"
                    >
                      <span
                        aria-hidden="true"
                        className={`block h-7 w-7 rounded-full border ${
                          i === ci
                            ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white"
                            : "border-black/15"
                        }`}
                        style={{ background: c.hex }}
                      />
                    </button>
                  ))}
                </div>
                <div className="mt-3">
                  <div className="price-num text-[22px] font-semibold tracking-tight text-[var(--accent2-strong)]">
                    {BRL(price)}
                  </div>
                  <p className="price-num text-sm font-semibold text-[var(--ok)]">
                    {BRL(price * (1 - COUPON_PIX_RATE))} no Pix com{" "}
                    {COUPON_CODE}
                  </p>
                  <p className="price-num text-sm text-[var(--dim)]">
                    em até 12x no cartão
                    <span className="block text-xs">
                      processado pelo Mercado Pago; parcelas/juros exibidos no formulário
                    </span>
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    className={`${btnSoft} flex-1 px-3`}
                    onClick={() => {
                      if (addToCart(p, ci, 0, 1) > 0) {
                        showToast(`${p.name} adicionado à sacola`);
                      }
                    }}
                  >
                    Adicionar
                  </button>
                  <button
                    type="button"
                    className={`${btnPrimary} flex-1 px-3 py-2.5`}
                    onClick={() => openDetail(p)}
                  >
                    Ver produto
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* banners promocionais: Mac e Apple Watch */}
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 pt-12 sm:px-6 md:grid-cols-2" aria-label="Mac e Apple Watch em destaque">
        {(
          [
            {
              id: "mac" as const,
              title: "Mac",
              text: "MacBook Air, MacBook Pro e Mac mini com chip Apple, lacrados e com nota fiscal.",
              productId: "macbook-air-m3-13-8-256",
              color: "Starlight",
              button: "Ver Macs",
            },
            {
              id: "watch" as const,
              title: "Apple Watch",
              text: "Ultra 2, Série 10, Série 9 e SE — escolha o tamanho da caixa e a pulseira.",
              productId: "watch-ultra-2-49-2023",
              color: "Natural · pulseira Laranja",
              button: "Ver Apple Watch",
            },
          ]
        ).map((b) => {
          const p = productById(b.productId);
          if (!p) return null;
          return (
            <article key={b.id} className="av-card av-card-hover overflow-hidden">
              <div className="flex h-full flex-col sm:flex-row">
                <div className="flex flex-1 flex-col justify-center p-7 sm:p-8">
                  <h3 className="text-3xl font-semibold tracking-tight">{b.title}</h3>
                  <p className="mt-2 leading-relaxed text-[var(--dim)]">{b.text}</p>
                  <p className="mt-4 text-sm font-medium text-[var(--dim)]">A partir de</p>
                  <p className="price-num text-3xl font-semibold tracking-tight text-[var(--accent)]">
                    {BRL(minPriceOf(b.id))}
                  </p>
                  <button
                    type="button"
                    onClick={() => goToCategory(b.id)}
                    className="mt-5 inline-flex w-fit items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7a1f33] to-[#a84a1a] px-6 py-3 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgba(122,31,51,0.22)] transition hover:brightness-110 active:scale-[0.98]"
                  >
                    {b.button}
                  </button>
                </div>
                <ProductPhoto
                  product={p}
                  colorName={b.color}
                  className="h-52 w-full shrink-0 bg-[#fbfbfd] object-contain p-4 sm:h-auto sm:w-2/5"
                />
              </div>
            </article>
          );
        })}
      </section>

      {/* catalog */}
      <main id="catalogo" className="mx-auto max-w-6xl scroll-mt-52 px-4 pt-16 sm:px-6 lg:scroll-mt-28">
        <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">Catálogo</h2>
        <p className="mt-2 text-lg text-[var(--dim)]">
          Do iPhone 15 ao iPhone 18 Pro Max, Apple Watch e Mac — escolha a
          cor abaixo de cada produto e veja a foto dela.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Todos"],
              ["iphone", "iPhone"],
              ["watch", "Apple Watch"],
              ["mac", "Mac"],
            ] as const
          ).map(([c, label]) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-4 py-2 text-[15px] font-medium shadow-[0_1px_4px_rgba(0,0,0,0.05)] transition ${
                category === c
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-white text-[var(--text)] hover:bg-[#fbfbfd]"
              }`}
            >
              {label}
            </button>
          ))}
          {(category === "all" || category === "iphone") &&
            ([ "all", 18, 17, 16, 15 ] as const).map((g) => (
            <button
              key={String(g)}
              type="button"
              aria-pressed={gen === g}
              onClick={() => setGen(g)}
              className={`rounded-full px-4 py-2 text-[15px] font-medium shadow-[0_1px_4px_rgba(0,0,0,0.05)] transition ${
                gen === g
                  ? "bg-[#f7e8ec] text-[var(--accent)]"
                  : "bg-white text-[var(--text)] hover:bg-[#fbfbfd]"
              }`}
            >
                {g === "all" ? "Todas as gerações" : `iPhone ${g}`}
              </button>
            ))}
          {(category === "all" || category === "iphone") && (
          <select
            aria-label="Filtrar por linha"
            value={line}
            onChange={(e) => setLine(e.target.value)}
            className="rounded-full border-0 bg-white px-4 py-2 text-[15px] font-medium shadow-[0_1px_4px_rgba(0,0,0,0.05)]"
          >
            <option value="">Todas as linhas</option>
            <option value="pro">Pro</option>
            <option value="base">Base</option>
            <option value="especial">Especiais</option>
          </select>
          )}
          <select
            aria-label="Ordenar catálogo"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-full border-0 bg-white px-4 py-2 text-[15px] font-medium shadow-[0_1px_4px_rgba(0,0,0,0.05)]"
          >
            <option value="relevancia">Relevância</option>
            <option value="novo">Mais novos</option>
            <option value="menor">Menor preço</option>
            <option value="maior">Maior preço</option>
          </select>
          <span className="ml-auto text-sm text-[var(--dim)]">
            {visible.length} modelo(s)
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="py-16 text-center">
            <h3 className="text-xl font-bold">Nenhum modelo encontrado</h3>
            <p className="mt-2 text-[var(--dim)]">
              Ajuste a busca ou limpe os filtros para ver o catálogo completo.
            </p>
            <button
              type="button"
              className={`${btnSoft} mt-4`}
              onClick={() => {
                setQuery("");
                setCategory("all");
                setGen("all");
                setLine("");
                setFavOnly(false);
              }}
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 pb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((p) => {
              const ci = cardColor[p.id] ?? 0;
              const color = p.colors[ci] ?? p.colors[0];
              const price = priceOf(p);
              const fav = favs.includes(p.id);
              if (!color) return null;
              return (
                <article
                  key={p.id}
                  className="relative flex flex-col av-card av-card-hover p-6"
                >
                  {p.badge && (
                    <span className="absolute left-4 top-4 rounded-full bg-[var(--accent2-strong)] px-2.5 py-0.5 text-xs font-semibold text-white">
                      {p.badge}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={fav ? `Remover ${p.name} dos favoritos` : `Favoritar ${p.name}`}
                    aria-pressed={fav}
                    onClick={() =>
                      setFavs((prev) =>
                        fav ? prev.filter((f) => f !== p.id) : [...prev, p.id],
                      )
                    }
                    className={`absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full ${fav ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
                  >
                    <HeartIcon filled={fav} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Ver detalhes do ${p.name}`}
                    onClick={() => openDetail(p)}
                    className="block w-full"
                  >
                    <ProductPhoto
                      product={p}
                      colorName={color.name}
                      className="h-56 w-full rounded-3xl bg-[#fbfbfd] object-contain p-3"
                    />
                  </button>
                  <h3 className="mt-4 text-[17px] font-semibold tracking-tight">{p.name}</h3>
                  <p className="text-sm text-[var(--dim)]">
                    {p.category === "watch"
                      ? `Caixa de ${p.screen} · ${p.chip}`
                      : p.category === "mac"
                        ? `${p.screen} · Chip ${p.chip} · ${p.storage[0]?.[0] ?? ""}`
                        : `Tela de ${p.screen} · Chip ${p.chip}`}
                  </p>
                  {p.category === "iphone" && (
                    <p className="mt-1.5 inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--ok)]/12 px-2.5 py-1 text-xs font-semibold text-[var(--ok)]">
                      <ShieldIcon size={13} /> Lacrado · Garantia Apple
                    </p>
                  )}
                  <div className="-ml-1.5 mt-1 flex flex-wrap" role="group" aria-label={`Cores do ${p.name}`}>
                    {p.colors.map((c, i) => (
                      <button
                        key={c.name}
                        type="button"
                        aria-label={`Cor ${c.name} do ${p.name}`}
                        aria-pressed={i === ci}
                        title={c.name}
                        onClick={() => setCardColor((prev) => ({ ...prev, [p.id]: i }))}
                        className="grid h-11 w-11 place-items-center rounded-full"
                      >
                        <span
                          aria-hidden="true"
                          className={`block h-8 w-8 rounded-full border ${
                            i === ci
                              ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white"
                              : "border-black/15"
                          }`}
                          style={{ background: c.hex }}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-[var(--dim)]">
                    {color.name} · {p.colors.length} cores
                  </p>
                  <div className="mt-3">
                    {p.old > 0 && (
                      <span className="price-num text-sm text-[var(--dim)]">
                        Referência:{" "}
                        <span className={p.old > price ? "line-through" : ""}>
                          {BRL(p.old)}
                        </span>
                      </span>
                    )}
                    {price > 0 ? (
                      <>
                        <div className="price-num text-[22px] font-semibold tracking-tight text-[var(--accent)]">
                          {BRL(price)}
                        </div>
                        <p className="price-num text-sm font-semibold text-[var(--ok)]">
                          {BRL(price * (1 - COUPON_PIX_RATE))} no Pix com{" "}
                          {COUPON_CODE}
                        </p>
                        <p className="price-num text-sm text-[var(--dim)]">
                          em até 12x no cartão
                          <span className="block text-xs">
                            processado pelo Mercado Pago; parcelas/juros exibidos no formulário
                          </span>
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-[22px] font-semibold tracking-tight">
                          Preço a definir
                        </div>
                        <p className="text-sm text-[var(--dim)]">
                          Valor ainda não informado para este modelo.
                        </p>
                      </>
                    )}
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      disabled={price <= 0}
                      className={`${btnSoft} flex-1`}
                      onClick={() => {
                        if (addToCart(p, ci, 0, 1) > 0) {
                          showToast(`${p.name} adicionado à sacola`);
                        }
                      }}
                    >
                      Adicionar
                    </button>
                    <button
                      type="button"
                      className={`${btnPrimary} flex-1 px-4 py-2.5`}
                      onClick={() => openDetail(p)}
                    >
                      {price > 0 ? "Comprar" : "Ver detalhes"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* delivery calculator */}
      <section id="entrega" className="mx-auto max-w-6xl scroll-mt-52 px-4 pt-16 sm:px-6 lg:scroll-mt-28">
        <div className="av-card p-6 sm:p-10">
          <h2 className="text-3xl font-semibold tracking-tight">Calcular entrega</h2>
          <p className="mt-1 text-[var(--dim)]">
            Prazo total de 7 a 10 dias úteis, contado da confirmação do
            pagamento e já incluindo até 3 dias úteis de compra/preparação do
            produto mais o transporte. Informe seu CEP para ver a estimativa
            de cada opção e os valores de frete.
          </p>
          <p className="mt-2 text-[var(--dim)]">
            Ou retire em Campinas/SP: escolha{" "}
            <strong className="text-[var(--text)]">
              "Retirada em Campinas (agendar pelo WhatsApp)"
            </strong>{" "}
            no fechamento da compra, com frete R$ 0 e sem informar endereço
            de entrega. Depois que o pagamento for aprovado, agendamos
            qualquer dia e horário com você pelo WhatsApp{" "}
            <a
              className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
            >
              (19) 3195-1955
            </a>
            . (O atendimento pelos canais de contato é das 8h às 18h.)
          </p>
          <form
            className="mt-4 flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const info = applyCep(cepCalc);
              setCepCalcError(info ? "" : "Digite um CEP válido com 8 números.");
            }}
          >
            <input
              aria-label="Seu CEP para calcular a entrega"
              inputMode="numeric"
              placeholder="00000-000"
              value={cepCalc}
              onChange={(e) => setCepCalc(formatCep(e.target.value))}
              className={inputCls}
            />
            <button type="submit" className={btnPrimary}>Calcular</button>
          </form>
          {cepCalcError && (
            <p className="mt-3 font-medium text-[var(--accent)]" role="alert">{cepCalcError}</p>
          )}
          {shipInfo && (
            <div className="mt-4 max-w-xl">
              <p className="text-[var(--dim)]">
                Entrega para <strong className="text-[var(--text)]">{shipInfo.cep}</strong> — {shipInfo.region}:
              </p>
              <ul className="mt-2 divide-y divide-[var(--border)]">
                {shipInfo.opts.map((o) => {
                  const free = o.id === "pac" && subtotal - discount >= FREE_PAC_THRESHOLD;
                  return (
                    <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                      <span>
                        <strong>{o.name}</strong>
                        <span className="block text-sm text-[var(--dim)]">{o.days}</span>
                      </span>
                      <span className={`price-num font-bold ${free ? "text-[var(--ok)]" : ""}`}>
                        {free ? "Grátis" : BRL(o.price)}
                      </span>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <strong>{PICKUP_OPTION.name}</strong>
                    <span className="block text-sm text-[var(--dim)]">
                      {PICKUP_OPTION.days}
                    </span>
                  </span>
                  <span className="price-num font-bold text-[var(--ok)]">
                    Grátis
                  </span>
                </li>
              </ul>
              {subtotal - discount < FREE_PAC_THRESHOLD && (
                <p className="text-sm text-[var(--dim)]">
                  Faltam {BRL(FREE_PAC_THRESHOLD - (subtotal - discount))} em compras
                  para o PAC sair grátis.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* orders */}
      <section id="pedidos" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight">Meus pedidos</h2>
        <p className="mt-2 max-w-3xl leading-relaxed text-[var(--dim)]">
          Seus pedidos ficam salvos neste navegador e a confirmação de
          cada um vai para o seu e-mail. Guarde também o código e o link de
          cada pedido com os botões "Enviar para meu WhatsApp/e-mail" — assim
          você reabre a confirmação em outro aparelho. Comprou em outro aparelho
          e perdeu o acesso? Fale com a loja pelo WhatsApp{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href={WHATSAPP_LINK}
            target="_blank"
            rel="noreferrer"
          >
            {COMPANY.whatsappDisplay}
          </a>{" "}
          ou pelo e-mail{" "}
          <a
            className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
            href={`mailto:${COMPANY.email}`}
          >
            {COMPANY.email}
          </a>
          , informando o código do pedido e o e-mail/telefone usados na
          compra.
        </p>
        {ordersLoading ? (
          <p className="mt-3 text-[var(--dim)]">Carregando pedidos…</p>
        ) : orders.length === 0 ? (
          <p className="mt-3 text-[var(--dim)]">
            Nenhum pedido neste navegador ainda. Quando você finalizar uma
            compra, o pedido e o pagamento (QR Code Pix, formulário de
            cartão ou link do Mercado Pago) aparecem aqui.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {orders.map((o) => (
              <li key={o.code} className="av-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>Pedido {o.code}</strong>
                  <OrderStatus order={o} />
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  {o.items.map((i) => `${i.qty}x ${i.name} ${i.color}`).join(" · ")}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {isPickupShippingLabel(o.shippingLabel)
                    ? o.shippingLabel
                    : `${o.shippingLabel} · CEP ${o.cep}`}
                </p>
                {isPickupShippingLabel(o.shippingLabel) && (
                  <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                    Após o pagamento aprovado, agendamos a retirada em
                    Campinas pelo WhatsApp{" "}
                    <a
                      className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                      href={WHATSAPP_LINK}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {COMPANY.whatsappDisplay}
                    </a>
                    .
                  </p>
                )}
                <p className="mt-1 text-sm text-[var(--dim)]">
                  {o.paymentMethod === "pix"
                    ? "Pagamento no Pix"
                    : o.paymentMethod === "cartao"
                      ? "Pagamento no cartão de crédito em até 12x"
                      : o.paymentMethod === "outros"
                        ? "Pagamento no boleto e outros meios (sem desconto do cupom)"
                        : "Pagamento pelo Mercado Pago"}
                  {o.discountCents > 0 &&
                    ` · ${couponDiscountLabel(o.paymentMethod)}: −${BRLCents(o.discountCents)}`}
                </p>
                <p className="price-num mt-2 text-lg font-semibold">
                  {BRLCents(o.totalCents)}
                </p>
                <p className="text-xs text-[var(--dim)]">
                  {new Date(o.createdAt).toLocaleString("pt-BR")}
                </p>
                {!isOrderPaid(o) &&
                  o.status === "link_pronto" &&
                  o.paymentMethod === "pix" && (
                    <button
                      type="button"
                      className={`${btnPrimary} mt-3 w-full`}
                      onClick={() => goToConfirmation(o.code)}
                    >
                      {isPixExpired(o)
                        ? "Gerar novo QR Code Pix"
                        : "Pagar no Pix"}
                    </button>
                  )}
                {!isOrderPaid(o) &&
                  o.status === "link_pronto" &&
                  o.paymentMethod === "cartao" &&
                  !o.initPoint && (
                    <button
                      type="button"
                      className={`${btnPrimary} mt-3 w-full`}
                      onClick={() => goToConfirmation(o.code)}
                    >
                      Pagar com cartão
                    </button>
                  )}
                {!isOrderPaid(o) &&
                  o.status === "link_pronto" &&
                  o.paymentMethod !== "pix" &&
                  o.initPoint && (
                    <a
                      href={o.initPoint}
                      target="_blank"
                      rel="noreferrer"
                      className={`${btnPrimary} mt-3 w-full`}
                    >
                      {o.paymentMethod === "cartao"
                        ? "Pagar com cartão pelo link já gerado"
                        : "Pagar no Mercado Pago"}
                    </a>
                  )}
                {o.status === "aguardando_link" && (
                  <p className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-[var(--dim)]">
                    <SpinnerIcon />{" "}
                    {o.paymentMethod === "pix"
                      ? "Gerando QR Code Pix…"
                      : o.paymentMethod === "cartao"
                        ? "Preparando pagamento com cartão…"
                        : "Gerando link de pagamento…"}
                  </p>
                )}
                {o.status === "falhou" && !isOrderPaid(o) && (
                  <div className="mt-3">
                    <p className="text-sm font-medium text-[var(--accent)]">
                      {o.error ??
                        (o.paymentMethod === "pix"
                          ? "Não foi possível gerar o QR Code Pix."
                          : o.paymentMethod === "cartao"
                            ? "Não foi possível preparar o pagamento com cartão."
                            : "Não foi possível gerar o link de pagamento.")}
                    </p>
                    <button
                      type="button"
                      className={`${btnSoft} mt-2`}
                      disabled={retryCheckout.isPending}
                      onClick={() => retryCheckout.mutate(o.code)}
                    >
                      {o.paymentMethod === "pix"
                        ? "Gerar QR Code Pix novamente"
                        : o.paymentMethod === "cartao"
                          ? "Preparar pagamento com cartão"
                          : "Gerar link novamente"}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className={`${btnSoft} mt-3 w-full`}
                  onClick={() => goToConfirmation(o.code)}
                >
                  Ver confirmação do pedido
                </button>
                <SaveConfirmation
                  order={o}
                  token={
                    orderCredentials.find((c) => c.code === o.code)?.token
                  }
                  compact
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* institucional: quem somos, trocas, termos, privacidade */}
      <LegalSections />

      {/* FAQ */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6" aria-label="Perguntas frequentes">
        <h2 className="text-3xl font-semibold tracking-tight">Perguntas frequentes</h2>
        <div className="mt-4 divide-y divide-[var(--border)] av-card px-6 sm:px-8">
          {[
            ["Como funciona o pagamento?", "Na sacola ou no fechamento da compra, você escolhe a forma de pagamento: Pix (QR Code e código copia-e-cola na página de confirmação do pedido), cartão de crédito em até 12x no formulário dentro do próprio site, sem sair da página, ou boleto e outros meios (link do Mercado Pago). O formulário de cartão é do Mercado Pago e nenhum dado de cartão passa por esta loja. As parcelas aparecem com valor e total, incluindo juros se houver, antes de você confirmar."],
            ["Qual o prazo de entrega?", "O prazo total é de 7 a 10 dias úteis, contado da confirmação do pagamento e já incluindo até 3 dias úteis de compra/preparação do produto mais o transporte. A estimativa exata depende do seu CEP e da opção escolhida (PAC, SEDEX ou Expresso na Grande São Paulo) — use a calculadora de entrega acima para ver prazos e valores."],
            ["Vocês têm retirada?", "Sim: escolha \"Retirada em Campinas (agendar pelo WhatsApp)\" no fechamento da compra, com frete R$ 0 e sem informar endereço de entrega. Depois que o pagamento for aprovado, agendamos qualquer dia e horário com você pelo WhatsApp (19) 3195-1955. O horário de atendimento (8h às 18h) vale para os canais de contato, não para a retirada agendada."],
            ["O iPhone é novo? Tem garantia?", "Sim: novo, lacrado, com nota fiscal, garantia legal de 90 dias (CDC) e garantia Apple de 1 ano. Você tem 7 dias corridos do recebimento para desistir da compra, sem precisar justificar (CDC) — veja a Política de troca e devolução no rodapé."],
            ["O cupom APPLEVERSE10 vale para tudo?", "Vale para todo o catálogo, conforme a forma de pagamento escolhida: 10% OFF sobre o subtotal no Pix e 5% OFF no cartão de crédito. No boleto, no saldo em conta e em outros meios o cupom não vale. Para usar, digite APPLEVERSE10 no campo de cupom da sacola, aplique e escolha Pix ou cartão antes de finalizar o pedido."],
          ].map(([q, a]) => (
            <details key={q} className="py-5">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 leading-relaxed text-[var(--dim)]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* benefícios no fim da página, antes do rodapé */}
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 pt-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4" aria-label="Vantagens da loja">
        {[
          { icon: <TruckIcon />, title: "Entrega para todo o Brasil", text: `Entrega em 7 a 10 dias úteis após a confirmação do pagamento. PAC grátis em compras a partir de ${BRL(FREE_PAC_THRESHOLD)}, com retirada em Campinas/SP mediante agendamento pelo WhatsApp, em qualquer dia e horário combinados.` },
          { icon: <CardIcon />, title: "10% OFF no Pix, 5% no cartão", text: `Com o cupom ${COUPON_CODE}: 10% OFF no Pix e 5% OFF no cartão de crédito em até 12x, pago aqui no site em formulário do Mercado Pago. No boleto e outros meios o cupom não vale. As parcelas aparecem com valor e total, incluindo juros se houver, antes de confirmar.` },
          { icon: <RefreshIcon />, title: "Troca e devolução", text: "7 dias corridos do recebimento para desistir da compra, conforme a política de trocas e devoluções." },
          { icon: <ShieldIcon />, title: "Compra segura", text: "Produtos lacrados, com nota fiscal, garantia legal de 90 dias e garantia Apple de 1 ano; pagamento pelo Mercado Pago." },
        ].map((b) => (
          <div key={b.title} className="av-card p-6">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#faf0f2] text-[var(--accent)]">{b.icon}</span>
            <h3 className="mt-4 font-semibold">{b.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{b.text}</p>
          </div>
        ))}
      </section>

      <StoreFooter wide />

      {/* cart drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Sacola de compras">
          <button
            type="button"
            aria-label="Fechar sacola"
            className="absolute inset-0 h-full w-full bg-black/40 backdrop-blur-sm"
            onClick={() => setCartOpen(false)}
          />
          <aside ref={(el) => { cartDialogRef.current = el; }} tabIndex={-1} className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl outline-none">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h3 className="text-xl font-semibold">Sua sacola</h3>
              <button type="button" aria-label="Fechar" onClick={() => setCartOpen(false)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-[var(--surface2)]">
                <XIcon />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <div className="py-10 text-center">
                  <h4 className="text-lg font-bold">Sua sacola está vazia</h4>
                  <p className="mt-2 text-[var(--dim)]">Escolha um iPhone, Apple Watch ou Mac no catálogo para começar.</p>
                  <button type="button" className={`${btnPrimary} mt-4`} onClick={() => setCartOpen(false)}>
                    Ver o catálogo
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-[var(--border)]">
                    {cart.map((item, idx) => {
                      const p = productById(item.productId);
                      if (!p) return null;
                      const productQty = cart
                        .filter((i) => i.productId === item.productId)
                        .reduce((s, i) => s + i.qty, 0);
                      const canIncrease =
                        productQty < MAX_QTY_PER_PRODUCT &&
                        cartCount < MAX_QTY_PER_ORDER;
                      return (
                        <li key={`${item.productId}-${item.colorName}-${item.storage}`} className="flex gap-3 py-4">
                          <ProductPhoto product={p} colorName={item.colorName} className="h-24 w-20 shrink-0 rounded-2xl bg-[#fbfbfd] object-contain p-1.5" />
                          <div className="flex-1">
                            <h4 className="font-bold">{p.name}</h4>
                            <p className="text-sm text-[var(--dim)]">{item.colorName} · {item.storage}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-0.5 py-0.5">
                                <button
                                  type="button"
                                  aria-label={`Diminuir quantidade do ${p.name}`}
                                  className="grid h-11 min-w-11 place-items-center rounded-full px-2 font-bold"
                                  onClick={() =>
                                    setCart((prev) =>
                                      prev
                                        .map((i, j) => (j === idx ? { ...i, qty: i.qty - 1 } : i))
                                        .filter((i) => i.qty >= 1),
                                    )
                                  }
                                >−</button>
                                <b className="min-w-5 text-center">{item.qty}</b>
                                <button
                                  type="button"
                                  aria-label={`Aumentar quantidade do ${p.name}`}
                                  disabled={!canIncrease}
                                  className="grid h-11 min-w-11 place-items-center rounded-full px-2 font-bold disabled:opacity-40"
                                  onClick={() =>
                                    setCart((prev) =>
                                      prev.map((i, j) =>
                                        j === idx ? { ...i, qty: i.qty + 1 } : i,
                                      ),
                                    )
                                  }
                                >+</button>
                              </span>
                              <b className="price-num">{BRL(cartUnit(item) * item.qty)}</b>
                            </div>
                            <button
                              type="button"
                              className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-[var(--accent)]"
                              onClick={() => setCart((prev) => prev.filter((_, j) => j !== idx))}
                            >
                              Remover
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {qtyLimitError(cart) && (
                    <p
                      role="alert"
                      className="mt-4 rounded-2xl bg-[#f7e8ec] px-4 py-3 text-sm font-medium text-[var(--accent)]"
                    >
                      {qtyLimitError(cart)} Ajuste as quantidades na
                      sacola para finalizar online.
                    </p>
                  )}
                  <form
                    className="mt-4 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = couponInput.trim().toUpperCase();
                      if (v === COUPON_CODE) {
                        setCoupon(v);
                        setCouponMsg(
                          "Cupom aplicado: 10% OFF no Pix e 5% OFF no cartão. No boleto e outros meios o cupom não vale — escolha a forma de pagamento abaixo.",
                        );
                      } else {
                        setCoupon(null);
                        setCouponMsg(`Cupom inválido. Experimente ${COUPON_CODE}.`);
                      }
                    }}
                  >
                    <input
                      aria-label="Cupom de desconto"
                      placeholder="Cupom de desconto"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className={inputCls}
                    />
                    <button type="submit" className={btnSoft}>Aplicar</button>
                  </form>
                  {couponMsg && <p className="mt-2 text-sm font-medium">{couponMsg}</p>}

                  <PaymentMethodSelector
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    couponApplied={!!coupon}
                    name="payment-bag"
                  />

                  <form
                    className="mt-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const info = applyCep(cepCalc);
                      if (!info) showToast("Digite um CEP válido com 8 números");
                    }}
                  >
                    <label className="font-semibold" htmlFor="cart-cep">Entrega (CEP)</label>
                    <span className="mt-1.5 flex gap-2">
                      <input
                        id="cart-cep"
                        aria-label="CEP para calcular a entrega"
                        inputMode="numeric"
                        placeholder="00000-000"
                        value={cepCalc || (shipInfo?.cep ?? "")}
                        onChange={(e) => setCepCalc(formatCep(e.target.value))}
                        className={inputCls}
                      />
                      <button type="submit" className={btnSoft}>Calcular</button>
                    </span>
                  </form>
                  <div className="mt-3 space-y-2">
                    {shipInfo?.opts.map((o) => {
                      const free = o.id === "pac" && subtotal - discount >= FREE_PAC_THRESHOLD;
                      return (
                        <label
                          key={o.id}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-4 py-3"
                        >
                          <span className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name="ship-cart"
                              aria-label={`Entrega ${o.name}, ${o.days}`}
                              value={o.id}
                              checked={shipChoiceId === o.id}
                              onChange={() => setShipChoiceId(o.id)}
                              className="h-5 w-5 accent-[var(--accent)]"
                            />
                            <span>
                              <strong>{o.name}</strong>
                              <span className="block text-sm text-[var(--dim)]">{o.days} · {shipInfo.region}</span>
                            </span>
                          </span>
                          <span className={`price-num font-bold ${free ? "text-[var(--ok)]" : ""}`}>
                            {free ? "Grátis" : BRL(o.price)}
                          </span>
                        </label>
                      );
                    })}
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-4 py-3">
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="ship-cart"
                          aria-label="Retirada em Campinas, agendar pelo WhatsApp, frete grátis"
                          value="retirada"
                          checked={isPickup}
                          onChange={() => setShipChoiceId("retirada")}
                          className="h-5 w-5 accent-[var(--accent)]"
                        />
                        <span>
                          <strong>{PICKUP_OPTION.name}</strong>
                          <span className="block text-sm text-[var(--dim)]">
                            Sem endereço de entrega · agendar após o
                            pagamento aprovado
                          </span>
                        </span>
                      </span>
                      <span className="price-num font-bold text-[var(--ok)]">
                        Grátis
                      </span>
                    </label>
                    {!shipInfo && !isPickup && (
                      <p className="text-sm text-[var(--dim)]">
                        Informe o CEP acima para ver PAC, SEDEX e Expresso —
                        ou escolha a retirada em Campinas.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
            {cart.length > 0 && (
              <div className="border-t border-[var(--border)] px-5 py-4 pb-safe">
                <dl className="space-y-1.5">
                  <div className="flex justify-between"><dt>Subtotal</dt><dd className="price-num">{BRL(subtotal)}</dd></div>
                  {discount > 0 && (
                    <div className="flex justify-between text-[var(--ok)]">
                      <dt>{couponDiscountLabel(paymentMethod)}</dt><dd className="price-num">−{BRL(discount)}</dd>
                    </div>
                  )}
                  {coupon && paymentMethod === "outros" && (
                    <div className="flex justify-between text-[#8a4b12]">
                      <dt>Cupom {COUPON_CODE} (não vale nesta forma)</dt>
                      <dd className="price-num">{BRL(0)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt>Frete</dt>
                    <dd className="price-num">{isPickup ? "Grátis (retirada)" : shipInfo ? (shipCost ? BRL(shipCost) : "Grátis") : "Calcule pelo CEP"}</dd>
                  </div>
                  <div className="flex justify-between text-lg font-semibold">
                    <dt>Total</dt><dd className="price-num">{BRL(total)}</dd>
                  </div>
                </dl>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                  {paymentMethod === "pix"
                    ? "Pagamento no Pix pelo Mercado Pago: o QR Code aparece na confirmação do pedido."
                    : paymentMethod === "cartao"
                      ? "Pagamento em até 12x no cartão aqui no site, em formulário do Mercado Pago; parcelas e juros, se houver, são exibidos antes de confirmar."
                      : "Pagamento pelo Mercado Pago no boleto e outros meios, sem desconto do cupom."}
                </p>
                <button type="button" className={`${btnPrimary} mt-4 w-full`} onClick={() => openCheckout()}>
                  Finalizar compra
                </button>
                <p className="mt-2 text-center text-xs text-[var(--dim)]">
                  10% OFF no Pix e 5% OFF no cartão com {COUPON_CODE} ·
                  pagamento pelo Mercado Pago.
                </p>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* product detail */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={`Detalhes do ${detail.name}`}>
          <button
            type="button"
            aria-label="Fechar detalhes"
            className="absolute inset-0 h-full w-full bg-black/40 backdrop-blur-sm"
            onClick={() => setDetailId(null)}
          />
          <div ref={(el) => { detailDialogRef.current = el; }} tabIndex={-1} className="relative max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-white p-6 pb-safe outline-none sm:rounded-[28px] sm:p-8">
            <button
              type="button"
              aria-label="Fechar"
              onClick={() => setDetailId(null)}
              className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full hover:bg-[var(--surface2)]"
            >
              <XIcon />
            </button>
            {(() => {
              const color = detail.colors[detailColor] ?? detail.colors[0];
              const tier = detail.storage[detailStorage] ?? detail.storage[0];
              if (!color || !tier) return null;
              const unit = unitFor(detail, tier[0]);
              return (
                <div className="grid gap-6 sm:grid-cols-[16rem_1fr]">
                  <div className="grid place-items-center self-start rounded-[28px] bg-[#fbfbfd] px-4 py-6">
                    <ProductPhoto product={detail} colorName={color.name} className="max-h-72 w-full object-contain" />
                  </div>
                  <div>
                    <h2 className="pr-8 text-2xl font-semibold tracking-tight">{detail.name}</h2>
                    <p className="mt-1 text-[var(--dim)]">
                      {detail.category === "watch"
                        ? `Caixa de ${detail.screen} · ${detail.chip}`
                        : detail.category === "mac"
                          ? `${detail.screen} · Chip ${detail.chip}`
                          : `Tela de ${detail.screen} · Chip ${detail.chip} · Lacrado, com garantia Apple e nota fiscal`}
                    </p>
                    <p className="mt-4 font-semibold">Cor: {color.name}</p>
                    <div className="-ml-0.5 mt-1 flex flex-wrap gap-0.5" role="group" aria-label="Escolher cor">
                      {detail.colors.map((c, i) => (
                        <button
                          key={c.name}
                          type="button"
                          aria-label={`Cor ${c.name}`}
                          aria-pressed={i === detailColor}
                          title={c.name}
                          onClick={() => {
                            setDetailColor(i);
                            setCardColor((prev) => ({ ...prev, [detail.id]: i }));
                          }}
                          className="grid h-11 w-11 place-items-center rounded-full"
                        >
                          <span
                            aria-hidden="true"
                            className={`block h-10 w-10 rounded-full border ${
                              i === detailColor
                                ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-white"
                                : "border-black/15"
                            }`}
                            style={{ background: c.hex }}
                          />
                        </button>
                      ))}
                    </div>
                    <p className="mt-4 font-semibold">
                      {detail.category === "watch" ? "Tamanho da caixa" : detail.category === "mac" ? "Memória e armazenamento" : "Armazenamento"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={detail.category === "watch" ? "Escolher tamanho da caixa" : detail.category === "mac" ? "Escolher memória e armazenamento" : "Escolher armazenamento"}>
                      {detail.storage.map(([label], i) => (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={i === detailStorage}
                          onClick={() => setDetailStorage(i)}
                          className={`rounded-full px-4 py-2 text-[15px] font-medium shadow-[0_1px_4px_rgba(0,0,0,0.05)] transition ${
                            i === detailStorage
                              ? "bg-[#f7e8ec] text-[var(--accent)]"
                              : "bg-[#f5f5f7] text-[var(--text)]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-4 font-semibold">Quantidade</p>
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-0.5 py-0.5">
                      <button type="button" aria-label="Diminuir quantidade" disabled={detailQty <= 1} className="grid h-11 min-w-11 place-items-center rounded-full px-2 font-bold disabled:opacity-40" onClick={() => setDetailQty((q) => Math.max(1, q - 1))}>−</button>
                      <b className="min-w-5 text-center">{detailQty}</b>
                      <button type="button" aria-label="Aumentar quantidade" disabled={detailQty >= MAX_QTY_PER_PRODUCT} className="grid h-11 min-w-11 place-items-center rounded-full px-2 font-bold disabled:opacity-40" onClick={() => setDetailQty((q) => Math.min(MAX_QTY_PER_PRODUCT, q + 1))}>+</button>
                    </span>
                    <div className="mt-5">
                      {detail.old > 0 && (
                        <span className="price-num text-sm text-[var(--dim)]">
                          Referência:{" "}
                          <span className={detail.old > unit ? "line-through" : ""}>{BRL(detail.old)}</span>
                        </span>
                      )}
                      {unit > 0 ? (
                        <>
                          <div className="price-num text-[28px] font-semibold tracking-tight text-[var(--accent)]">{BRL(unit)}</div>
                          <p className="price-num text-[15px] font-semibold text-[var(--ok)]">
                            {BRL(unit * (1 - COUPON_PIX_RATE))} no Pix com o
                            cupom {COUPON_CODE} (10% OFF)
                          </p>
                          <p className="price-num text-sm text-[var(--dim)]">
                            ou {BRL(unit * 0.95)} no cartão com o cupom (5%
                            OFF), em até 12x · boleto e outros meios sem
                            desconto do cupom
                            <span className="block text-xs">
                              Parcelas e juros, se houver, são exibidos no formulário de cartão.
                            </span>
                          </p>
                          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                            Garantia legal de 90 dias (CDC), além da garantia
                            Apple de 1 ano acionada pela assistência
                            autorizada ou pelo suporte da Apple com a nota
                            fiscal. Defeito confirmado: troca, reparo ou
                            devolução do valor, com retorno por conta da
                            loja — veja a{" "}
                            <a
                              className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                              href="/trocas-e-devolucoes"
                              target="_blank"
                              rel="noreferrer"
                            >
                              política de troca e devolução
                            </a>
                            .
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="text-3xl font-semibold tracking-tight">Preço a definir</div>
                          <p className="text-sm text-[var(--dim)]">
                            O valor deste modelo ainda não foi informado.
                          </p>
                        </>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={unit <= 0}
                        className={btnSoft}
                        onClick={() => {
                          if (
                            addToCart(detail, detailColor, detailStorage, detailQty) > 0
                          ) {
                            setDetailId(null);
                            setCartOpen(true);
                          }
                        }}
                      >
                        Adicionar à sacola
                      </button>
                      <button
                        type="button"
                        disabled={unit <= 0}
                        className={btnPrimary}
                        onClick={() => {
                          if (
                            addToCart(detail, detailColor, detailStorage, detailQty) > 0
                          ) {
                            openCheckout(true);
                          }
                        }}
                      >
                        Comprar agora
                      </button>
                    </div>
                    <h3 className="mt-6 font-semibold">
                      Especificações confirmadas
                    </h3>
                    <ul className="mt-2 space-y-1 text-sm leading-relaxed text-[var(--dim)]">
                      {confirmedSpecs(detail).map(([label, value]) => (
                        <li key={label}>
                          <strong className="text-[var(--text)]">
                            {label}:
                          </strong>{" "}
                          {value}
                        </li>
                      ))}
                    </ul>
                    <form
                      className="mt-5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const info = calcShipping(detailCep);
                        setDetailShip(info);
                        setDetailShipError(info ? "" : "Digite um CEP válido com 8 números.");
                        if (info) applyCep(detailCep);
                      }}
                    >
                      <label className="font-semibold" htmlFor="detail-cep">Calcular entrega</label>
                      <span className="mt-1.5 flex max-w-sm gap-2">
                        <input
                          id="detail-cep"
                          aria-label="CEP para calcular a entrega deste produto"
                          inputMode="numeric"
                          placeholder="Seu CEP"
                          value={detailCep}
                          onChange={(e) => setDetailCep(formatCep(e.target.value))}
                          className={inputCls}
                        />
                        <button type="submit" className={btnSoft}>Calcular</button>
                      </span>
                    </form>
                    <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                      Ou escolha{" "}
                      <strong className="text-[var(--text)]">
                        "Retirada em Campinas (agendar pelo WhatsApp)"
                      </strong>{" "}
                      no fechamento da compra: frete R$ 0, sem endereço de
                      entrega, com agendamento após o pagamento aprovado.
                    </p>
                    {detailShipError && (
                      <p className="mt-2 font-medium text-[var(--accent)]" role="alert">{detailShipError}</p>
                    )}
                    {detailShip && (
                      <ul className="mt-3 max-w-sm divide-y divide-[var(--border)]">
                        {detailShip.opts.map((o) => {
                          const free = o.id === "pac" && unit * detailQty >= FREE_PAC_THRESHOLD;
                          return (
                            <li key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                              <span>
                                <strong>{o.name}</strong>
                                <span className="block text-sm text-[var(--dim)]">{o.days}</span>
                              </span>
                              <span className={`price-num font-bold ${free ? "text-[var(--ok)]" : ""}`}>
                                {free ? "Grátis" : BRL(o.price)}
                              </span>
                            </li>
                          );
                        })}
                        <li className="flex items-center justify-between gap-3 py-2.5">
                          <span>
                            <strong>{PICKUP_OPTION.name}</strong>
                            <span className="block text-sm text-[var(--dim)]">
                              {PICKUP_OPTION.days}
                            </span>
                          </span>
                          <span className="price-num font-bold text-[var(--ok)]">
                            Grátis
                          </span>
                        </li>
                      </ul>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* checkout */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Finalizar pedido">
          <button
            type="button"
            aria-label="Fechar checkout"
            className="absolute inset-0 h-full w-full bg-black/40 backdrop-blur-sm"
            onClick={() => setCheckoutOpen(false)}
          />
          <div ref={(el) => { checkoutDialogRef.current = el; }} tabIndex={-1} className="relative max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-white p-6 pb-safe outline-none sm:rounded-[28px] sm:p-8">
            <button
              type="button"
              aria-label="Fechar"
              onClick={() => setCheckoutOpen(false)}
              className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full hover:bg-[var(--surface2)]"
            >
              <XIcon />
            </button>

            {checkoutStep === "form" ? (
              <>
                <h2 className="pr-8 text-2xl font-semibold tracking-tight">Finalizar pedido</h2>
                <p className="mt-1 text-[var(--dim)]">
                  {cartCount} item(ns) · Total de{" "}
                  <strong className="price-num text-[var(--text)]">{BRL(total)}</strong>
                  {isPickup || shipInfo ? "" : " · frete calculado pelo CEP"}
                </p>
                <form className="mt-5 space-y-4" onSubmit={submitCheckout}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block font-semibold">Nome completo</span>
                      <input
                        required
                        maxLength={120}
                        aria-label="Nome completo"
                        autoComplete="name"
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block font-semibold">E-mail</span>
                      <input
                        required
                        maxLength={160}
                        aria-label="E-mail"
                        type="email"
                        autoComplete="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block font-semibold">Telefone / WhatsApp</span>
                      <input
                        required
                        maxLength={30}
                        aria-label="Telefone ou WhatsApp"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(11) 99999-9999"
                        value={form.phone}
                        onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                        className={inputCls}
                      />
                    </label>
                    {!isPickup && (
                      <label className="block">
                        <span className="mb-1.5 block font-semibold">CEP</span>
                        <input
                        maxLength={10}
                          aria-label="CEP"
                          inputMode="numeric"
                          autoComplete="postal-code"
                          placeholder="00000-000"
                          value={form.cep}
                          onChange={(e) => {
                            const cep = formatCep(e.target.value);
                            setForm((f) => ({ ...f, cep }));
                            if (cep.replace(/\D/g, "").length === 8) applyCep(cep);
                          }}
                          className={inputCls}
                        />
                      </label>
                    )}
                  </div>

                  <fieldset>
                    <legend className="font-semibold">
                      Entrega ou retirada
                    </legend>
                    <div className="mt-2 space-y-2">
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="ship-checkout"
                            aria-label="Retirada em Campinas, agendar pelo WhatsApp, frete grátis"
                            value="retirada"
                            checked={isPickup}
                            onChange={() => setShipChoiceId("retirada")}
                            className="h-5 w-5 accent-[var(--accent)]"
                          />
                          <span>
                            <strong>{PICKUP_OPTION.name}</strong>
                            <span className="block text-sm text-[var(--dim)]">
                              Sem endereço de entrega · agendamos dia e
                              horário pelo WhatsApp após o pagamento aprovado
                            </span>
                          </span>
                        </span>
                        <span className="price-num font-bold text-[var(--ok)]">
                          Grátis
                        </span>
                      </label>
                      {isPickup ? (
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] px-4 py-3">
                          <input
                            type="radio"
                            name="ship-checkout"
                            aria-label="Entrega no meu endereço por PAC, SEDEX ou Expresso"
                            value="entrega"
                            checked={false}
                            onChange={() =>
                              setShipChoiceId(shipInfo?.opts[0]?.id ?? "pac")
                            }
                            className="h-5 w-5 accent-[var(--accent)]"
                          />
                          <span>
                            <strong>Entrega no meu endereço</strong>
                            <span className="block text-sm text-[var(--dim)]">
                              PAC, SEDEX ou Expresso, calculados pelo CEP
                            </span>
                          </span>
                        </label>
                      ) : shipInfo && shipInfo.cep === formatCep(form.cep) ? (
                        shipInfo.opts.map((o) => {
                          const free = o.id === "pac" && subtotal - discount >= FREE_PAC_THRESHOLD;
                          return (
                            <label
                              key={o.id}
                              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border)] px-4 py-3"
                            >
                              <span className="flex items-center gap-2.5">
                                <input
                                  type="radio"
                                  name="ship-checkout"
                                  aria-label={`Entrega ${o.name}, ${o.days}`}
                                  value={o.id}
                                  checked={(shipChoice?.id ?? "pac") === o.id}
                                  onChange={() => setShipChoiceId(o.id)}
                                  className="h-5 w-5 accent-[var(--accent)]"
                                />
                                <span>
                                  <strong>{o.name}</strong>
                                  <span className="block text-sm text-[var(--dim)]">{o.days} · {shipInfo.region}</span>
                                </span>
                              </span>
                              <span className={`price-num font-bold ${free ? "text-[var(--ok)]" : ""}`}>
                                {free ? "Grátis" : BRL(o.price)}
                              </span>
                            </label>
                          );
                        })
                      ) : (
                        <p className="text-sm leading-relaxed text-[var(--dim)]">
                          Para entrega, informe o CEP acima e escolha PAC,
                          SEDEX ou Expresso — ou escolha a retirada em
                          Campinas.
                        </p>
                      )}
                    </div>
                    {isPickup && (
                      <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                        Para a retirada, precisamos só dos seus dados de
                        contato e identificação acima. Depois que o pagamento
                        for aprovado, agendamos o dia e o horário pelo
                        WhatsApp {COMPANY.whatsappDisplay}.
                      </p>
                    )}
                  </fieldset>

                  {!isPickup && (
                    <>
                      <label className="block">
                        <span className="mb-1.5 block font-semibold">Endereço completo</span>
                        <input
                      maxLength={240}
                          aria-label="Endereço completo"
                          autoComplete="street-address"
                          placeholder="Rua, número, bairro, complemento"
                          value={form.address}
                          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                          className={inputCls}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1.5 block font-semibold">Cidade / UF</span>
                        <input
                      maxLength={120}
                          aria-label="Cidade e UF"
                          placeholder="Ex.: São Paulo / SP"
                          value={form.city}
                          onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                          className={inputCls}
                        />
                      </label>
                    </>
                  )}

                  <PaymentMethodSelector
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                    couponApplied={!!coupon}
                    name="payment-checkout"
                  />

                  <dl className="space-y-1.5 rounded-xl bg-[var(--surface2)] px-4 py-3">
                    <div className="flex justify-between"><dt>Subtotal</dt><dd className="price-num">{BRL(subtotal)}</dd></div>
                    {discount > 0 && (
                      <div className="flex justify-between text-[var(--ok)]">
                        <dt>{couponDiscountLabel(paymentMethod)}</dt><dd className="price-num">−{BRL(discount)}</dd>
                      </div>
                    )}
                    {coupon && paymentMethod === "outros" && (
                      <div className="flex justify-between text-[#8a4b12]">
                        <dt>Cupom {COUPON_CODE} (não vale nesta forma)</dt>
                        <dd className="price-num">{BRL(0)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt>Frete</dt>
                      <dd className="price-num">{isPickup ? "Grátis (retirada)" : shipInfo ? (shipCost ? BRL(shipCost) : "Grátis") : "A calcular"}</dd>
                    </div>
                    <div className="flex justify-between text-lg font-semibold">
                      <dt>Total</dt><dd className="price-num">{BRL(total)}</dd>
                    </div>
                  </dl>

                  {checkoutError && (
                    <p className="font-medium text-[var(--accent)]" role="alert">{checkoutError}</p>
                  )}
                  <button
                    type="submit"
                    className={`${btnPrimary} w-full`}
                    disabled={createOrder.isPending || cart.length === 0}
                  >
                    {createOrder.isPending ? (
                      <><SpinnerIcon /> Criando pedido…</>
                    ) : paymentMethod === "pix" ? (
                      "Confirmar e gerar QR Code Pix"
                    ) : paymentMethod === "cartao" ? (
                      "Confirmar e pagar com cartão"
                    ) : (
                      "Confirmar e gerar pagamento no Mercado Pago"
                    )}
                  </button>
                  <p className="text-center text-sm leading-relaxed text-[var(--dim)]">
                    Ao finalizar a compra, você concorda com os{" "}
                    <a
                      className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                      href="/termos-de-uso"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Termos de uso
                    </a>{" "}
                    e a{" "}
                    <a
                      className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
                      href="/politica-de-privacidade"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Política de privacidade
                    </a>
                    .
                  </p>
                  <p className="text-center text-xs leading-relaxed text-[var(--dim)]">
                    {COMPANY.legalName} · CNPJ {COMPANY.cnpj} ·{" "}
                    {COMPANY.email}
                  </p>
                  <p className="text-center text-xs leading-relaxed text-[var(--dim)]">
                    {paymentMethod === "pix" ? (
                      <>
                        Você paga no Pix pelo QR Code ou código copia-e-cola
                        na página de confirmação do pedido, processado pelo
                        Mercado Pago.
                      </>
                    ) : paymentMethod === "cartao" ? (
                      <>
                        Você paga com cartão de crédito em até 12x aqui
                        mesmo, no formulário do Mercado Pago na página de
                        confirmação do pedido, sem sair do site. As
                        parcelas aparecem com valor e total, incluindo
                        juros se houver, antes de confirmar. Nenhum dado
                        de cartão passa por esta loja.
                      </>
                    ) : (
                      <>
                        Você paga no ambiente do Mercado Pago, com boleto e
                        outros meios. O cupom {COUPON_CODE} não vale nesta
                        forma de pagamento.
                      </>
                    )}
                  </p>
                </form>
              </>
            ) : (
              <div className="py-2 text-center">
                <h2 className="text-[22px] font-semibold tracking-tight">
                  Pedido {orderCode} criado
                </h2>
                {currentOrder && (
                  <p className="price-num mt-2 text-lg">
                    Total de <strong>{BRLCents(currentOrder.totalCents)}</strong>
                  </p>
                )}
                {(!currentOrder || currentOrder.status === "aguardando_link") && (
                  <>
                    <p className="mt-6 inline-flex items-center gap-2 font-medium text-[var(--dim)]">
                      <SpinnerIcon />{" "}
                      {currentOrder?.paymentMethod === "pix"
                        ? "Gerando seu QR Code Pix…"
                        : currentOrder?.paymentMethod === "cartao"
                          ? "Preparando o pagamento com cartão…"
                          : "Gerando seu link de pagamento do Mercado Pago…"}
                    </p>
                    <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                      Isso leva alguns instantes. Você pode fechar esta janela: o
                      pagamento fica salvo em <strong>Meus pedidos</strong> assim que
                      estiver pronto.
                    </p>
                  </>
                )}
                {currentOrder?.status === "link_pronto" &&
                  currentOrder.paymentMethod === "pix" && (
                    <>
                      <p className="mx-auto mt-4 inline-flex items-center gap-2 font-semibold text-[var(--ok)]">
                        <CheckIcon /> QR Code Pix pronto
                      </p>
                      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                        Abra a página de confirmação do pedido para pagar
                        pelo QR Code ou código copia-e-cola. O pagamento
                        também fica em Meus pedidos.
                      </p>
                    </>
                  )}
                {currentOrder?.status === "link_pronto" &&
                  currentOrder.paymentMethod === "cartao" &&
                  !currentOrder.initPoint && (
                    <div className="text-left">
                      <CardPaymentBlock
                        order={currentOrder}
                        token={
                          orderCredentials.find(
                            (c) => c.code === currentOrder.code,
                          )?.token
                        }
                        onSettled={() => {
                          void refreshOrder(currentOrder.code, orderCredentials);
                          void refreshOrders(orderCredentials);
                        }}
                      />
                    </div>
                  )}
                {currentOrder?.status === "link_pronto" &&
                  currentOrder.paymentMethod !== "pix" &&
                  currentOrder.initPoint && (
                  <>
                    <p className="mx-auto mt-4 inline-flex items-center gap-2 font-semibold text-[var(--ok)]">
                      <CheckIcon /> Link de pagamento pronto
                    </p>
                    <a
                      href={currentOrder.initPoint}
                      target="_blank"
                      rel="noreferrer"
                      className={`${btnPrimary} mt-5 w-full text-lg`}
                    >
                      {currentOrder.paymentMethod === "cartao"
                        ? "Pagar com cartão pelo link já gerado"
                        : "Pagar no Mercado Pago"}
                    </a>
                    <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--dim)]">
                      {currentOrder.paymentMethod === "cartao"
                        ? "Pague com cartão de crédito em até 12x. As condições do parcelamento, incluindo juros se houver, são exibidas no pagamento."
                        : "Pague com boleto e outros meios no Mercado Pago."}{" "}
                      O link também fica em Meus pedidos, caso precise
                      voltar depois.
                    </p>
                  </>
                )}
                {currentOrder?.status === "falhou" && (
                  <>
                    <p className="mx-auto mt-4 max-w-sm font-medium text-[var(--accent)]" role="alert">
                      {currentOrder.error ??
                        (currentOrder.paymentMethod === "pix"
                          ? "Não foi possível gerar o QR Code Pix."
                          : currentOrder.paymentMethod === "cartao"
                            ? "Não foi possível preparar o pagamento com cartão."
                            : "Não foi possível gerar o link de pagamento.")}
                    </p>
                    <button
                      type="button"
                      className={`${btnPrimary} mt-5 w-full`}
                      disabled={retryCheckout.isPending}
                      onClick={() => retryCheckout.mutate(currentOrder.code)}
                    >
                      {retryCheckout.isPending ? (
                        <><SpinnerIcon /> Tentando de novo…</>
                      ) : currentOrder.paymentMethod === "pix" ? (
                        "Gerar QR Code Pix novamente"
                      ) : currentOrder.paymentMethod === "cartao" ? (
                        "Preparar pagamento com cartão"
                      ) : (
                        "Gerar link novamente"
                      )}
                    </button>
                  </>
                )}
                {orderCode && (
                  <button
                    type="button"
                    className={`${btnSoft} mt-4 w-full`}
                    onClick={() => {
                      setCheckoutOpen(false);
                      goToConfirmation(orderCode);
                    }}
                  >
                    Ver página de confirmação do pedido
                  </button>
                )}
                <button
                  type="button"
                  className={`${btnSoft} mt-4`}
                  onClick={() => {
                    setCheckoutOpen(false);
                    document.getElementById("pedidos")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Ver em Meus pedidos
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Instagram button — sits directly above the WhatsApp
          button in the bottom-right corner, with the same z-30 stacking,
          so it never covers the WhatsApp button, the sacola button or
          the "Finalizar compra" button. */}
      <a
        href={INSTAGRAM_LINK}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Ver a AppleVerse no Instagram"
        title="Instagram da AppleVerse"
        className="fixed bottom-safe-offset-22 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(45deg,#f09433_0%,#e6683c_25%,#dc2743_50%,#cc2366_75%,#bc1888_100%)] text-white shadow-[0_10px_28px_rgba(0,0,0,0.18)] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2743] sm:bottom-safe-offset-24 sm:right-6 sm:h-16 sm:w-16"
      >
        <InstagramIcon />
      </a>

      {/* Floating WhatsApp button — z-30 keeps it above page content and
          footer but below the header (z-40) and the sacola / checkout
          drawers and modals (z-50), so it never covers the sacola button
          or the "Finalizar compra" button. */}
      <a
        href={WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar com a AppleVerse no WhatsApp"
        title="Falar no WhatsApp"
        className="fixed bottom-safe-offset-5 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_rgba(0,0,0,0.18)] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] sm:right-6 sm:h-16 sm:w-16"
      >
        <WhatsAppIcon />
      </a>

      {toast && (
        <div
          role="status"
          className="av-toast fixed bottom-safe-offset-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-[#1d1d1f]/90 px-5 py-3 font-medium text-white shadow-xl backdrop-blur"
        >
          {toast}
        </div>
      )}
      <CookieBanner consent={cookieConsent} onChoice={chooseCookieConsent} />
    </div>
  );
}

/* ---------- save your order confirmation (audit M2) ----------
   Automatic order e-mails go out via Resend (order received + payment
   approved); these buttons remain as a manual backup: the customer saves/sends
   the confirmation to themselves over WhatsApp or e-mail. The link is
   the canonical store URL with the order's personal access token, so
   it reopens the confirmation on another device — hence the warning
   not to share it. Recovery without the link goes through the store's
   WhatsApp/e-mail with the order code and the purchase data. */
function SaveConfirmation({
  order,
  token,
  compact = false,
}: {
  order: Order;
  token?: string;
  compact?: boolean;
}) {
  const publicLink = `https://appleverse.com.br/pedido/${order.code}`;
  const link =
    publicLink + (token ? `?token=${encodeURIComponent(token)}` : "");
  const summary = [
    `Confirmação do meu pedido AppleVerse ${order.code}`,
    order.items
      .map((i) => `${i.qty}x ${i.name} ${i.storage} ${i.color}`)
      .join("; "),
    `Total: ${BRLCents(order.totalCents)}`,
    `Forma de pagamento: ${
      order.paymentMethod === "pix"
        ? "Pix"
        : order.paymentMethod === "cartao"
          ? "cartão de crédito em até 12x"
          : order.paymentMethod === "outros"
            ? "boleto e outros meios (sem desconto do cupom)"
            : "Mercado Pago"
    }`,
    ...(order.discountCents > 0
      ? [
          `${couponDiscountLabel(order.paymentMethod)}: −${BRLCents(order.discountCents)}`,
        ]
      : []),
    order.shippingLabel,
  ];
  const paymentLine =
    order.paymentMethod === "pix"
      ? isOrderPaid(order)
        ? ["Pagamento Pix aprovado."]
        : [
            "Pagamento no Pix: abra a confirmação do pedido para ver o QR Code e o código copia-e-cola.",
          ]
      : order.paymentMethod === "cartao" && !order.initPoint
        ? isOrderPaid(order)
          ? ["Pagamento com cartão aprovado."]
          : [
              "Pagamento com cartão: abra a confirmação do pedido para pagar no formulário, sem sair do site.",
            ]
        : order.initPoint
          ? [
              order.paymentMethod === "cartao"
                ? `Link de pagamento com cartão já gerado: ${order.initPoint}`
                : `Link de pagamento no Mercado Pago: ${order.initPoint}`,
            ]
          : [];
  /* The tokenized link stays in the customer's own e-mail/browser: the
     WhatsApp share URL would carry the access token in its query string
     (logs/referrers, forwarding), so WhatsApp gets only the tokenless
     order URL and code. */
  const message = [
    ...summary,
    `Link do pedido (pessoal, não compartilhe): ${link}`,
    ...paymentLine,
  ].join("\n");
  const whatsappMessage = [
    ...summary,
    `Acompanhar pedido: ${publicLink}`,
    "O link pessoal de acesso ao pedido foi enviado para o meu e-mail.",
    ...paymentLine,
  ].join("\n");
  const whatsappHref = `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappMessage)}`;
  const emailHref =
    `mailto:${order.customerEmail}` +
    `?subject=${encodeURIComponent(`Confirmação do pedido AppleVerse ${order.code}`)}` +
    `&body=${encodeURIComponent(message)}`;
  const buttons = (
    <div className="flex flex-wrap gap-2">
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        aria-label={`Enviar confirmação do pedido ${order.code} para meu WhatsApp`}
        className={`${btnSoft} flex-1 px-3 text-center text-sm`}
      >
        Enviar para meu WhatsApp
      </a>
      <a
        href={emailHref}
        aria-label={`Enviar confirmação do pedido ${order.code} para meu e-mail`}
        className={`${btnSoft} flex-1 px-3 text-center text-sm`}
      >
        Enviar para meu e-mail
      </a>
    </div>
  );
  if (compact) {
    return (
      <div className="mt-3">
        <p className="mb-2 text-sm leading-relaxed text-[var(--dim)]">
          Enviamos a confirmação para o seu e-mail. Guarde também o código{" "}
          <strong className="text-[var(--text)]">{order.code}</strong> e o link
          deste pedido: envie para você agora e reabra em qualquer aparelho.
        </p>
        {buttons}
      </div>
    );
  }
  return (
    <section
      aria-label="Guardar a confirmação do pedido"
      className="mt-4 av-card p-6 sm:p-8"
    >
      <h2 className="text-[22px] font-semibold tracking-tight">
        Guarde a confirmação do seu pedido
      </h2>
      <p className="mt-2 leading-relaxed text-[var(--dim)]">
        Enviamos a confirmação para o seu e-mail. Para não perder o acesso
        ao pedido e ao pagamento, envie também o código{" "}
        <strong className="text-[var(--text)]">{order.code}</strong> e o link
        pessoal desta página para o seu WhatsApp ou e-mail — assim você
        reabre a confirmação mesmo trocando de aparelho. Não compartilhe
        esse link: ele abre os dados do seu pedido.
      </p>
      <div className="mt-4">{buttons}</div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
        Perdeu o código ou trocou de aparelho sem salvar? Fale com a loja
        pelo WhatsApp{" "}
        <a
          className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
          href={WHATSAPP_LINK}
          target="_blank"
          rel="noreferrer"
        >
          {COMPANY.whatsappDisplay}
        </a>{" "}
        ou pelo e-mail{" "}
        <a
          className="font-medium text-[var(--text)] underline-offset-4 hover:underline"
          href={`mailto:${COMPANY.email}`}
        >
          {COMPANY.email}
        </a>
        , informando o código do pedido (se tiver) e o e-mail/telefone usados
        na compra, que localizamos seu pedido.
      </p>
    </section>
  );
}

function OrderStatus({ order }: { order: Order }) {
  if (isOrderPaid(order)) {
    return (
      <span className="rounded-full bg-[var(--ok)]/15 px-3 py-1 text-xs font-semibold text-[var(--ok)]">
        Pagamento aprovado
      </span>
    );
  }
  if (order.status === "link_pronto") {
    return (
      <span className="rounded-full bg-[var(--ok)]/15 px-3 py-1 text-xs font-semibold text-[var(--ok)]">
        {order.paymentMethod === "pix"
          ? isPixExpired(order)
            ? "QR Code Pix expirado"
            : "Aguardando pagamento Pix"
          : "Aguardando pagamento"}
      </span>
    );
  }
  if (order.status === "falhou") {
    return (
      <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-semibold text-[var(--accent)]">
        {order.paymentMethod === "pix"
          ? "QR Code não gerado"
          : order.paymentMethod === "cartao"
            ? "Cartão não preparado"
            : "Link não gerado"}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-[var(--accent2)]/15 px-3 py-1 text-xs font-semibold text-[#a84a1a]">
      {order.paymentMethod === "pix"
        ? "Gerando QR Code Pix…"
        : order.paymentMethod === "cartao"
          ? "Preparando cartão…"
          : "Gerando link…"}
    </span>
  );
}
