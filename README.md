# AppleVerse — loja pública (Vercel + appleverse.com.br)

Versão completa e independente da loja para rodar fora do Muse, no seu
domínio **appleverse.com.br**: os mesmos 30 produtos (11 iPhones, 7 Apple
Watches e 12 Macs), as mesmas fotos por cor, sacola, calculadora de entrega
por CEP, cupom APPLEVERSE10 (**10% OFF no Pix e 5% OFF no cartão de
crédito**; sem desconto no boleto, no saldo e em outros meios), pedidos
salvos e pagamento pelo **Mercado Pago em produção** (Pix direto com QR
Code, cartão em até 12x no formulário dentro do próprio site ou boleto).

> Esta pasta é um projeto novo e separado. A loja dentro do Muse continua
> existindo como seu painel de testes; a loja que vende de verdade é esta.

## Como ela funciona

| Parte | Onde roda |
|---|---|
| Vitrine, sacola e checkout (React + Vite) | Vercel (site estático) |
| Pedidos e pagamento (`/api/*`) | Funções serverless da Vercel |
| Pedidos | Postgres (Neon, plano gratuito) |
| Pagamento | Mercado Pago (Pix direto e cartão transparente via `/v1/payments` + Checkout Pro só no boleto/outros) — o Access Token fica **só** na variável de ambiente `MERCADO_PAGO_ACCESS_TOKEN`, nunca no código; a chave pública do formulário de cartão fica em `MERCADO_PAGO_PUBLIC_KEY` |

O servidor recalcula todos os preços a partir do catálogo (`src/catalog.ts`
e `api/_catalog.ts` — mantenha os dois iguais) antes de criar o pedido: o
navegador do cliente nunca define o valor cobrado.

**Preço só pelo catálogo (desde 24/12/2026):** o antigo ajuste de preço
pela vitrine (`price_overrides`) foi desativado para a loja, as páginas
estáticas `/produto/<id>` e o feed do Merchant Center nunca mostrarem
preços diferentes. `GET /api/store` retorna os overrides sempre vazios
(e a chave pública do Mercado Pago para o formulário de cartão) e
`POST /api/store/set-price` responde desativado (com limite de
tentativas por IP); nenhuma chave de administrador é necessária — se a
variável `LOJA_ADMIN_KEY` ainda existir na Vercel, ela pode ser apagada.
Para mudar um preço: edite o catálogo (as duas cópias), regenere as
páginas estáticas e o feed, e faça um novo deploy.

**Cupom por forma de pagamento (desde 28/12/2026):** o cliente escolhe
a forma de pagamento na sacola/checkout **antes** de gerar o pagamento
(Pix é o padrão) e o servidor recalcula tudo a partir dela: cupom
APPLEVERSE10 vale 10% OFF no Pix e 5% OFF no cartão de crédito, e não
vale no boleto, no saldo em conta nem em outros meios (sem
`paymentMethod` válido, o servidor trata como "outros", sem desconto).
O PAC grátis a partir de R$ 4.999 continua sobre o subtotal já com
desconto, e os preços do catálogo não mudaram. Cada caminho trava o
desconto na construção do pagamento:

- **Pix:** pagamento Pix direto no servidor (`POST /v1/payments`,
  `payment_method_id: "pix"`, validade de ~24h) — nunca preferência do
  Checkout Pro, onde o saldo em conta não pode ser excluído e vazaria
  os 10%. A confirmação do pedido mostra o QR Code, o código
  copia-e-cola com botão de copiar, o valor e a validade, e atualiza
  sozinha até aprovar; se o Pix expirar, o retry gera um QR novo.
- **Cartão (checkout transparente, desde 28/12/2026):** o pedido nasce
  pronto para pagar (`link_pronto`, sem preferência e sem `init_point`)
  e a página de confirmação mostra o **Card Payment Brick** oficial do
  Mercado Pago (SDK `https://sdk.mercadopago.com/js/v2`, chave pública
  de `MERCADO_PAGO_PUBLIC_KEY` via `GET /api/store`): o cliente digita
  o cartão sem sair do site, o Brick tokeniza no navegador (dado de
  cartão nunca passa pelo nosso servidor) e exibe até 12 parcelas com
  valor e total, incluindo juros do cliente se houver — nunca prometa
  parcelamento sem juros. O cupom de 5% já está no total do pedido,
  que é o valor cobrado: `POST /api/orders/card-payment` recebe só o
  token do Brick + parcelas + identificação do pagador (CPF/CNPJ
  repassado ao Mercado Pago, nunca logado nem guardado), valida
  pedido/token/forma/parcelas, cobra o total salvo no banco via
  `POST /v1/payments` (`three_d_secure_mode: "optional"`, descritor
  `APPLEVERSE`) com chave de idempotência determinística por tentativa
  (hash de código + token do cartão), trava no banco contra duas
  submissões simultâneas, limite de 10 tentativas/hora por pedido e
  devolve aprovado/recusado/em análise/`pending_challenge` (3D Secure
  renderizado pelo Status Screen Brick). Pagamento já
  aprovado/pendente/em análise/desafio é reverificado e devolvido sem
  criar outra cobrança; recusado/cancelado permite tentar outro
  cartão. Saldo em conta e linha de crédito **não são oferecidos**
  nesse caminho. **Sem `MERCADO_PAGO_PUBLIC_KEY` na Vercel, o site
  mostra o cartão como temporariamente indisponível** (com Pix/WhatsApp
  como saída, sem cair para o Checkout Pro redirecionado) — criar a
  variável e redeployar ativa o formulário sem mudar código. Pedidos
  antigos de cartão com `init_point` já gerado continuam pagando pelo
  link antigo.
- **Boleto e outros meios:** preferência normal do Checkout Pro, sem
  desconto do cupom; a sacola/checkout avisam isso quando o cupom está
  aplicado.

Pedidos antigos sem `payment_method`: com desconto, o retry usa as
exclusões do caminho cartão no Checkout Pro; sem desconto, preferência
normal. A verificação de pagamento (webhook e retorno) confere aprovado
+ `external_reference` + BRL + valor exato **e o meio**: pedido Pix só
é marcado pago se `payment_method_id` for `pix`, e pedido cartão só se
`payment_type_id` for `credit_card` — `account_money` só vale para
pedido antigo de cartão que já tem `init_point` (o saldo que o Checkout
Pro não exclui); meio divergente é logado e não marca pago nem envia o
e-mail de aprovado. O webhook continua sendo a fonte de verdade para
marcar pago e enviar o e-mail. Na leitura do pedido com token, um Pix
pendente ou um cartão pendente/em análise/desafio 3D Secure é
reverificado no Mercado Pago para a página atualizar mesmo sem webhook.
As colunas novas (`payment_method`, `pix_qr_code`,
`pix_qr_code_base64`, `pix_ticket_url`, `pix_expires_at`,
`card_payment_claim_at`) são criadas por migração idempotente no
primeiro uso.

**Retirada em Campinas:** o checkout oferece "Retirada em Campinas
(agendar pelo WhatsApp)" com frete R$ 0, validada no servidor como as
demais opções e sem exigir endereço de entrega (só nome, e-mail e
telefone/WhatsApp). Depois que o pagamento é aprovado, o dia e o
horário são agendados pelo WhatsApp da loja.

**E-mails automáticos (Resend, desde 25/12/2026):** ao criar o pedido
(com o pagamento pronto) o cliente recebe "Pedido recebido" com itens,
total e link pessoal de confirmação — no Pix, com a instrução de pagar
pelo QR Code/código na confirmação e a validade; no cartão, com a
instrução de pagar no formulário da própria confirmação (pedido antigo
com link já gerado recebe o link); no boleto/outros, com o link do
Mercado Pago. A linha de desconto nomeia o cupom e a forma
(ex.: "Desconto do cupom APPLEVERSE10 no Pix"). Quando o pagamento é
verificado como aprovado no servidor — pelo webhook
`/api/orders/webhook` (notification_url do pagamento/preferência) ou,
como reserva, pelo retorno/leitura da página de confirmação — recebe
"Pagamento aprovado" com
os próximos passos e o prazo/retirada. Cada e-mail sai uma única vez por
pedido (trava no banco + chave de idempotência do Resend). Remetente:
`AppleVerse <pedidos@enviar.appleverse.com.br>` (domínio verificado no
Resend), respostas para `contato@appleverse.com.br`. Sem a variável
`RESEND_API_KEY` nenhum e-mail é enviado e o checkout segue normal. Na
página de confirmação e em "Meus pedidos" continuam os botões para o cliente
enviar o código e o link pessoal do pedido para o próprio WhatsApp ou
e-mail e reabrir em outro aparelho; sem o link, a recuperação é pelo
WhatsApp/e-mail da loja informando o código e os dados da compra.

**Segurança:** `vercel.json` envia uma Content-Security-Policy
compatível com GTM/GA4/Google Ads/Google Avaliações do Consumidor
(tags só após o aceite de cookies), o SDK/Bricks do Mercado Pago
(`sdk.mercadopago.com` em `script-src`; `api.mercadopago.com` e
`*.mercadopago.com.br`/`*.mercadopago.com` em connect/frame/img/form),
Instagram e WhatsApp. `/pedido/*` segue `noindex` e sem nenhuma tag do
Google.
Nenhuma chave de administrador é guardada no navegador (a antiga
`av-admin-key` é removida do `localStorage` ao carregar).

## Passo a passo do deploy

### 1. Código no GitHub

Repositório da loja: **matheusbaptista26-max/appleverse**
(https://github.com/matheusbaptista26-max/appleverse) — o código desta
pasta já está na raiz dele, e as 54 fotos dos produtos também: elas
ficam em `src/src/assets/products` (com o `src` duplicado mesmo — foi
a pasta criada no envio manual) e o código já busca as fotos de lá.
Não inclua nenhum arquivo `.env` com valores reais (o `.gitignore`
já bloqueia).

### 2. Crie o projeto na Vercel

1. Entre em [vercel.com](https://vercel.com) e clique em **Add New → Project**.
2. Importe o repositório. A Vercel detecta o Vite sozinha
   (Build Command `vite build`, Output `dist`) — não mude nada.
3. Antes do primeiro deploy, crie o banco e as variáveis (passos 3 e 4);
   depois clique em **Deploy**.

### 3. Crie o banco de dados (pedidos)

1. No projeto da Vercel: **Storage → Create Database → Neon (Postgres)**.
2. Aceite o plano gratuito e conclua: a Vercel cria a variável
   `DATABASE_URL` automaticamente no projeto.
3. A tabela `orders` é criada sozinha no primeiro pedido — você não roda
   nenhum SQL.

### 4. Configure as variáveis de ambiente

Em **Settings → Environment Variables**, crie (ambiente **Production**):

| Nome | Valor |
|---|---|
| `MERCADO_PAGO_ACCESS_TOKEN` | Access Token de **produção** da sua conta Mercado Pago (segredo, só no servidor) |
| `MERCADO_PAGO_PUBLIC_KEY` | Chave **pública** de produção da mesma aplicação (formulário de cartão no site; não é segredo e não se deriva do Access Token) |
| `DATABASE_URL` | Preenchida pela integração do Neon (passo 3) |
| `SITE_URL` | `https://appleverse.com.br` |
| `RESEND_API_KEY` | Chave de API do Resend (e-mails automáticos de pedido) |

Onde pegar as credenciais de produção: entre no Mercado Pago →
**Seu negócio → Configurações → Integrações** (painel de desenvolvedor) →
sua aplicação → **Credenciais de produção** → *Access Token* e *Chave
pública* (Public Key), da **mesma aplicação**. Confira que são as
credenciais de produção (as de teste cobram de mentira). **Nunca** cole
o Access Token em código, commit, print ou conversa pública — ele
equivale à senha da sua conta de recebimentos. Se um dia ele vazar, gere
outro no painel e troque a variável. A chave pública pode ir para o
navegador (o servidor a expõe em `GET /api/store`); sem ela, o cartão
aparece como temporariamente indisponível no site.

Depois de salvar as variáveis, faça um novo deploy
(**Deployments → ⋯ → Redeploy**) para elas valerem.

### 5. Teste antes do domínio

Abra o endereço temporário do projeto (`seu-projeto.vercel.app`), monte um
pedido e finalize: no Pix, a confirmação mostra o QR Code/código
copia-e-cola; no cartão, o formulário aparece na própria confirmação
(com as parcelas e o total); no boleto, o botão **Pagar no Mercado
Pago** abre o checkout real. Com a credencial de produção, um
pagamento de verdade cai na sua conta — para testar sem dinheiro, troque
temporariamente a variável pela credencial de **teste** num deploy de
*Preview*, e volte para a de produção no deploy principal.

## Apontar o appleverse.com.br para a Vercel (Registro.br)

### 6. Adicione o domínio na Vercel

1. No projeto: **Settings → Domains → Add** → `appleverse.com.br`.
2. Adicione também `www.appleverse.com.br` e escolha redirecionar o `www`
   para o domínio principal (a Vercel sugere isso sozinha).
3. A Vercel mostra os registros DNS exatos que ela espera. Os valores
   padrão dela são os do passo 7 — se a tela mostrar valores diferentes,
   **valem os da tela**.

### 7. Ajuste o DNS no Registro.br

1. Entre em [registro.br](https://registro.br) → seu domínio →
   **DNS → Editar zona DNS** (se o domínio estiver usando os servidores do
   provedor de hospedagem antigo, troque antes para os servidores do
   Registro.br ou edite a zona onde ela estiver).
2. Deixe a zona assim:

   | Tipo | Nome (host) | Valor |
   |---|---|---|
   | A | *(vazio / raiz)* | `76.76.21.21` |
   | CNAME | `www` | `cname.vercel-dns.com` |

3. Salve. A propagação costuma levar de alguns minutos até algumas horas
   (em casos raros, até 24–48 h). A Vercel detecta sozinha, marca o domínio
   como **Valid** e emite o certificado HTTPS (cadeado) automaticamente —
   você não compra nem instala certificado.

### 8. Confira

- `https://appleverse.com.br` abre a loja com cadeado.
- `https://www.appleverse.com.br` redireciona para o domínio principal.
- Faça um pedido de teste e pague: o valor cai na sua conta do Mercado
  Pago com a referência do pedido (`AV-…`).

## Operação da loja

- **Pedidos**: ficam salvos no banco; o cliente acompanha os dele em
  "Meus pedidos" no próprio navegador, e cada pagamento aparece no seu
  painel do Mercado Pago com o código do pedido.
- **Mudar um preço ou o catálogo** (produto novo, cor nova, preço): edite
  `src/catalog.ts` **e** `api/_catalog.ts` (são cópias gêmeas), regenere as
  páginas estáticas `public/produto/*.html` e o feed do Merchant Center
  com os mesmos valores, e faça um novo deploy — a Vercel publica sozinha
  a cada push na branch principal. Não existe mais ajuste de preço pela
  vitrine, justamente para esses preços nunca divergirem.
- **Problemas**: erros de deploy e das funções aparecem em
  **Deployments → (deploy) → Functions / Build Logs** no painel da Vercel.

## Rodar localmente (opcional)

```bash
npm install
npx vercel link   # conecta esta pasta ao projeto
npx vercel env pull .env.local
npx vercel dev    # site + funções /api na sua máquina
```
