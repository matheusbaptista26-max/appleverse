# AppleVerse — loja pública (Vercel + appleverse.com.br)

Versão completa e independente da loja para rodar fora do Muse, no seu
domínio **appleverse.com.br**: os mesmos 31 produtos (11 iPhones, 8 Apple
Watches e 12 Macs), as mesmas fotos por cor, sacola, calculadora de entrega
por CEP, cupom APPLEVERSE10, pedidos salvos e checkout do **Mercado Pago
Checkout Pro em produção** (Pix, cartão em até 12x ou boleto).

> Esta pasta é um projeto novo e separado. A loja dentro do Muse continua
> existindo como seu painel de testes; a loja que vende de verdade é esta.

## Como ela funciona

| Parte | Onde roda |
|---|---|
| Vitrine, sacola e checkout (React + Vite) | Vercel (site estático) |
| Pedidos, preços e link de pagamento (`/api/*`) | Funções serverless da Vercel |
| Pedidos e preços ajustados | Postgres (Neon, plano gratuito) |
| Pagamento | Mercado Pago Checkout Pro — o Access Token fica **só** na variável de ambiente `MERCADO_PAGO_ACCESS_TOKEN`, nunca no código |

O servidor recalcula todos os preços a partir do catálogo (`src/catalog.ts`
e `api/_catalog.ts` — mantenha os dois iguais) antes de criar o pedido: o
navegador do cliente nunca define o valor cobrado.

## Passo a passo do deploy

### 1. Código no GitHub

Repositório da loja: **matheusbaptista26-max/appleverse**
(https://github.com/matheusbaptista26-max/appleverse) — o código desta
pasta já está na raiz dele. Falta só subir as 54 fotos dos produtos:
no repositório, abra a pasta `src/assets/products`, clique em
**Add file → Upload files** e envie os 54 arquivos `.jpg` dessa pasta.
Sem elas, a publicação na Vercel não conclui. Não inclua nenhum arquivo
`.env` com valores reais (o `.gitignore` já bloqueia).

### 2. Crie o projeto na Vercel

1. Entre em [vercel.com](https://vercel.com) e clique em **Add New → Project**.
2. Importe o repositório. A Vercel detecta o Vite sozinha
   (Build Command `vite build`, Output `dist`) — não mude nada.
3. Antes do primeiro deploy, crie o banco e as variáveis (passos 3 e 4);
   depois clique em **Deploy**.

### 3. Crie o banco de dados (pedidos e preços)

1. No projeto da Vercel: **Storage → Create Database → Neon (Postgres)**.
2. Aceite o plano gratuito e conclua: a Vercel cria a variável
   `DATABASE_URL` automaticamente no projeto.
3. As tabelas `orders` e `price_overrides` são criadas sozinhas no primeiro
   pedido — você não roda nenhum SQL.

### 4. Configure as variáveis de ambiente

Em **Settings → Environment Variables**, crie (ambiente **Production**):

| Nome | Valor |
|---|---|
| `MERCADO_PAGO_ACCESS_TOKEN` | Access Token de **produção** da sua conta Mercado Pago |
| `DATABASE_URL` | Preenchida pela integração do Neon (passo 3) |
| `LOJA_ADMIN_KEY` | Uma chave longa inventada por você — protege o ajuste de preços |
| `SITE_URL` | `https://appleverse.com.br` |

Onde pegar o Access Token de produção: entre no Mercado Pago →
**Seu negócio → Configurações → Integrações** (painel de desenvolvedor) →
sua aplicação de Checkout Pro → **Credenciais de produção** → *Access
Token*. Confira que é a credencial de produção (a de teste começa com o
mesmo formato, mas cobra de mentira). **Nunca** cole esse token em código,
commit, print ou conversa pública — ele equivale à senha da sua conta de
recebimentos. Se um dia ele vazar, gere outro no painel e troque a variável.

Depois de salvar as variáveis, faça um novo deploy
(**Deployments → ⋯ → Redeploy**) para elas valerem.

### 5. Teste antes do domínio

Abra o endereço temporário do projeto (`seu-projeto.vercel.app`), monte um
pedido e finalize: a loja cria o pedido, gera o link e o botão **Pagar no
Mercado Pago** abre o checkout real. Com a credencial de produção, um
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
- **Ajustar um preço**: abra o produto na loja, expanda **Ajustar preço da
  loja**, informe a sua `LOJA_ADMIN_KEY` e o novo preço. Vale na hora, para
  a vitrine e para o checkout, sem novo deploy. Sem a chave, ninguém altera
  preço nenhum.
- **Mudar o catálogo** (produto novo, cor nova, preço de tabela): edite
  `src/catalog.ts` **e** `api/_catalog.ts` (são cópias gêmeas) e faça um
  novo deploy — a Vercel publica sozinha a cada push na branch principal.
- **Problemas**: erros de deploy e das funções aparecem em
  **Deployments → (deploy) → Functions / Build Logs** no painel da Vercel.

## Rodar localmente (opcional)

```bash
npm install
npx vercel link   # conecta esta pasta ao projeto
npx vercel env pull .env.local
npx vercel dev    # site + funções /api na sua máquina
```
