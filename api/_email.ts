// Automatic order e-mails via Resend (https://api.resend.com/emails).
// The API key is read ONLY from process.env.RESEND_API_KEY (set in the
// Vercel dashboard) — it never ships in code. If the variable is absent
// or Resend rejects the call, sending is skipped/failed softly: e-mail
// must never break checkout or payment handling.
//
// Sender domain enviar.appleverse.com.br was verified in Resend on
// 2026-12-25 (DKIM/SPF in Registro.br). Replies go to the store inbox.

export interface EmailOrderItem {
  name: string;
  color: string;
  storage: string;
  qty: number;
  unitCents: number;
}

export type EmailPaymentMethod = "pix" | "cartao" | "outros";

export interface EmailOrder {
  code: string;
  items: EmailOrderItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  shippingLabel: string;
  customerName: string;
  customerEmail: string;
  accessToken: string | null;
  initPoint: string | null;
  /** Method chosen at checkout; null on legacy orders. */
  paymentMethod: EmailPaymentMethod | null;
  /** Pix charge expiry (ISO), for Pix orders. */
  pixExpiresAt: string | null;
}

const FROM = "AppleVerse <pedidos@enviar.appleverse.com.br>";
const REPLY_TO = "contato@appleverse.com.br";
const WHATSAPP_DISPLAY = "(19) 3195-1955";
const WHATSAPP_LINK = "https://wa.me/551931951955";
const LEGAL_NAME = "70.579.862 MATHEUS BAPTISTA FERREIRA";
const CNPJ = "70.579.862/0001-04";

function siteUrl(): string {
  return (process.env.SITE_URL ?? "https://appleverse.com.br").replace(
    /\/$/,
    "",
  );
}

function brl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isPickup(order: EmailOrder): boolean {
  return order.shippingLabel.startsWith("Retirada em Campinas");
}

function confirmationLink(order: EmailOrder): string {
  const base = `${siteUrl()}/pedido/${order.code}`;
  /* Personal link (with the order access token) so the confirmation
     reopens on any device; the e-mail warns not to share it. */
  return order.accessToken
    ? `${base}?token=${encodeURIComponent(order.accessToken)}`
    : base;
}

function deliveryText(order: EmailOrder, paid: boolean): string {
  if (isPickup(order)) {
    return paid
      ? `Retirada em Campinas: agora é só agendar o dia e o horário com a gente pelo WhatsApp ${WHATSAPP_DISPLAY}. A disponibilidade do produto é confirmada no agendamento.`
      : `Retirada em Campinas (frete R$ 0): depois que o pagamento for aprovado, agendamos o dia e o horário com você pelo WhatsApp ${WHATSAPP_DISPLAY}.`;
  }
  return paid
    ? "Prazo de entrega: 7 a 10 dias úteis a partir da confirmação do pagamento, incluindo a compra/preparação do produto e o transporte. É uma estimativa, não uma data garantida — avisamos por aqui e pelo WhatsApp se algo mudar."
    : "Prazo de entrega: 7 a 10 dias úteis a partir da confirmação do pagamento, incluindo a compra/preparação do produto e o transporte. É uma estimativa, não uma data garantida.";
}

function itemsText(order: EmailOrder): string[] {
  return order.items.map(
    (i) =>
      `${i.qty}x ${i.name} ${i.storage} ${i.color} — ${brl(i.unitCents * i.qty)}`,
  );
}

function totalsText(order: EmailOrder): string[] {
  const lines = [`Subtotal: ${brl(order.subtotalCents)}`];
  if (order.discountCents > 0) {
    /* The discount line names the coupon and the method it applied
       to (10% on Pix, 5% on credit card). */
    const label =
      order.paymentMethod === "pix"
        ? "Desconto do cupom APPLEVERSE10 no Pix"
        : order.paymentMethod === "cartao"
          ? "Desconto do cupom APPLEVERSE10 no cartão"
          : "Desconto do cupom APPLEVERSE10";
    lines.push(`${label}: -${brl(order.discountCents)}`);
  }
  lines.push(
    `Frete: ${order.shippingCents === 0 ? "Grátis" : brl(order.shippingCents)} (${order.shippingLabel})`,
  );
  lines.push(`Total: ${brl(order.totalCents)}`);
  return lines;
}

function footerText(): string[] {
  return [
    `Dúvidas? Fale com a gente pelo WhatsApp ${WHATSAPP_DISPLAY} ou responda este e-mail (${REPLY_TO}). Atendimento das 8h às 18h.`,
    "",
    `AppleVerse · ${LEGAL_NAME} · CNPJ ${CNPJ}`,
    "Rua Manuel Dias da Silva, 388 – Vila Industrial, Campinas/SP, CEP 13035-220",
    siteUrl(),
  ];
}

function htmlBody(paragraphs: string[], order: EmailOrder): string {
  const items = itemsText(order)
    .map((l) => `<li>${esc(l)}</li>`)
    .join("");
  const totals = totalsText(order)
    .map((l) => `<div>${esc(l)}</div>`)
    .join("");
  const paras = paragraphs.map((p) => `<p>${esc(p)}</p>`).join("");
  return [
    `<div style="font-family:Arial,Helvetica,sans-serif;color:#1c1c1e;line-height:1.55;max-width:560px;margin:0 auto;padding:24px">`,
    `<h1 style="color:#7a1f33;font-size:22px;margin:0 0 16px">AppleVerse</h1>`,
    paras,
    `<h2 style="font-size:16px;margin:20px 0 8px">Itens do pedido ${esc(order.code)}</h2>`,
    `<ul style="margin:0;padding-left:20px">${items}</ul>`,
    `<div style="margin-top:12px">${totals}</div>`,
    `<p style="margin-top:20px"><a href="${esc(confirmationLink(order))}" style="color:#7a1f33;font-weight:bold">${
      order.paymentMethod === "cartao" && !order.initPoint
        ? "Pagar com cartão na confirmação do pedido"
        : "Ver a confirmação do pedido"
    }</a> (link pessoal, não compartilhe)</p>`,
    order.initPoint
      ? `<p><a href="${esc(order.initPoint)}" style="color:#7a1f33;font-weight:bold">${
          order.paymentMethod === "cartao"
            ? "Pagar com cartão pelo link já gerado"
            : "Pagar no Mercado Pago"
        }</a></p>`
      : "",
    `<p>Dúvidas? <a href="${WHATSAPP_LINK}" style="color:#7a1f33">WhatsApp ${WHATSAPP_DISPLAY}</a> ou responda este e-mail. Atendimento das 8h às 18h.</p>`,
    `<hr style="border:none;border-top:1px solid #e5e5ea;margin:24px 0">`,
    `<p style="color:#6e6e73;font-size:13px">AppleVerse · ${LEGAL_NAME} · CNPJ ${CNPJ}<br>Rua Manuel Dias da Silva, 388 – Vila Industrial, Campinas/SP, CEP 13035-220<br><a href="${siteUrl()}" style="color:#6e6e73">${siteUrl()}</a></p>`,
    `</div>`,
  ].join("\n");
}

async function sendEmail(args: {
  to: string;
  subject: string;
  text: string;
  html: string;
  idempotencyKey: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        /* Resend dedupes retries with the same key for 24h, on top of
           the database claim in _lib.ts. */
        "Idempotency-Key": args.idempotencyKey,
      },
      body: JSON.stringify({
        from: FROM,
        to: [args.to],
        reply_to: REPLY_TO,
        subject: args.subject,
        text: args.text,
        html: args.html,
      }),
    });
    if (!res.ok) {
      console.error(`Resend recusou o e-mail: HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(
      "Falha ao enviar e-mail pelo Resend:",
      e instanceof Error ? e.message : "erro desconhecido",
    );
    return false;
  }
}

function firstName(order: EmailOrder): string {
  return order.customerName.trim().split(/\s+/)[0] ?? "";
}

function pixExpiryText(order: EmailOrder): string {
  if (!order.pixExpiresAt) return "";
  const d = new Date(order.pixExpiresAt);
  if (Number.isNaN(d.getTime())) return "";
  const when = d.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return ` O código Pix vale até ${when} (horário de Brasília); se expirar sem pagamento, abra a confirmação do pedido para gerar um novo QR Code.`;
}

/** E-mail sent right after the order and its payment are created. */
export async function sendOrderCreatedEmail(
  order: EmailOrder,
): Promise<boolean> {
  const paymentParagraph =
    order.paymentMethod === "pix"
      ? `Ele ainda não está pago: para concluir, pague no Pix pelo QR Code ou pelo código copia-e-cola na página de confirmação do pedido (link pessoal abaixo).${pixExpiryText(order)} Assim que o Pix for aprovado, a confirmação do pagamento chega em outro e-mail.`
      : order.paymentMethod === "cartao"
        ? order.initPoint
          ? "Ele ainda não está pago: para concluir, pague com cartão de crédito em até 12x pelo link de pagamento já gerado abaixo (condições e juros, se houver, são exibidos no pagamento). Se você já pagou, pode desconsiderar o link — a confirmação do pagamento chega em outro e-mail."
          : "Ele ainda não está pago: para concluir, pague com cartão de crédito em até 12x no formulário da página de confirmação do pedido (link pessoal abaixo), sem sair do site — o pagamento é processado pelo Mercado Pago e os dados do cartão não passam pela loja. As parcelas, com valor e total incluindo juros se houver, aparecem no formulário antes de confirmar. Se você já pagou, pode desconsiderar — a confirmação do pagamento chega em outro e-mail."
        : "Ele ainda não está pago: para concluir, pague pelo link do Mercado Pago abaixo (boleto e outros meios). Se você já pagou, pode desconsiderar o link — a confirmação do pagamento chega em outro e-mail.";
  const paragraphs = [
    `Olá, ${firstName(order)}! Recebemos seu pedido ${order.code} na AppleVerse.`,
    paymentParagraph,
    deliveryText(order, false),
  ];
  const text = [
    ...paragraphs,
    "",
    `Itens do pedido ${order.code}:`,
    ...itemsText(order),
    "",
    ...totalsText(order),
    "",
    ...(order.initPoint
      ? [
          order.paymentMethod === "cartao"
            ? `Link de pagamento com cartão já gerado: ${order.initPoint}`
            : `Link de pagamento no Mercado Pago: ${order.initPoint}`,
          "",
        ]
      : []),
    `Confirmação do pedido (link pessoal, não compartilhe): ${confirmationLink(order)}`,
    "",
    ...footerText(),
  ].join("\n");
  return sendEmail({
    to: order.customerEmail,
    subject: `Pedido ${order.code} recebido — AppleVerse`,
    text,
    html: htmlBody(paragraphs, order),
    idempotencyKey: `appleverse-order-created-${order.code}`,
  });
}

/** E-mail sent once the Mercado Pago payment is verified as approved. */
export async function sendOrderPaidEmail(
  order: EmailOrder,
): Promise<boolean> {
  const paragraphs = [
    `Olá, ${firstName(order)}! O pagamento do seu pedido ${order.code} foi aprovado. Obrigado pela compra!`,
    isPickup(order)
      ? "Próximo passo: agendar a retirada."
      : "Próximo passo: vamos comprar/preparar seu produto e enviar dentro do prazo abaixo. Você recebe a nota fiscal da AppleVerse junto com o produto.",
    deliveryText(order, true),
  ];
  const text = [
    ...paragraphs,
    "",
    `Itens do pedido ${order.code}:`,
    ...itemsText(order),
    "",
    ...totalsText(order),
    "",
    `Confirmação do pedido (link pessoal, não compartilhe): ${confirmationLink(order)}`,
    "",
    ...footerText(),
  ].join("\n");
  const paidOrder: EmailOrder = { ...order, initPoint: null };
  return sendEmail({
    to: order.customerEmail,
    subject: `Pagamento aprovado — pedido ${order.code} · AppleVerse`,
    text,
    html: htmlBody(paragraphs, paidOrder),
    idempotencyKey: `appleverse-order-paid-${order.code}`,
  });
}
