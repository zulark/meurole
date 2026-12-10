# MeuRolê

Plataforma de venda de ingressos **multi-empresa** e **mobile-first**, feita para aguentar picos de venda (abertura de vendas, pré-vendas, shows esgotando em minutos) **sem vender o mesmo ingresso duas vezes**.

- **Comprador** (app Expo): descobre eventos, entra na fila, compra com Pix ou cartão, recebe a credencial com QR rotativo e pede reembolso.
- **Empresa** (painel Next.js): cria eventos, sessões, tipos de ingresso, lotes e pré-vendas, acompanha vendas, gerencia reembolsos e equipe.

> **Status:** Fase 4 (apps) em andamento. A API está completa: domínio base, venda e pós-venda.

![Arquitetura do MeuRolê](./diagrams/architecture.svg)

Casos de uso, DER, sequências e máquinas de estado estão em [`diagrams/`](./diagrams).

---

## Stack

| Camada     | Tecnologia                                                                        |
| ---------- | --------------------------------------------------------------------------------- |
| Monorepo   | TypeScript 6 (ESM), pnpm workspaces, Turborepo                                    |
| API        | NestJS 12 + Fastify, contratos Zod → OpenAPI (Swagger em `/docs`), workers BullMQ |
| Banco      | Postgres (Supabase), Drizzle ORM + SQL explícito, postgres.js                     |
| Auth       | Supabase Auth; a API valida o JWT localmente via JWKS                             |
| Redis      | Fila virtual, rate limit, cache, jobs                                             |
| Pagamentos | Stripe (Pix + cartão), webhooks idempotentes, reconciliação                       |
| App        | Expo SDK 58, Expo Router, TanStack Query                                          |
| Painel     | Next.js 16 (App Router), Tailwind                                                 |
| Testes     | Vitest, Testcontainers (Postgres 17 + Redis reais), k6                            |
| Observação | OpenTelemetry, Pino, Grafana/Tempo/Loki/Prometheus                                |

## Arquitetura

- **O Postgres garante a correção; o Redis protege o Postgres.** Nenhuma regra de negócio depende do Redis: se ele cair, o sistema fica mais lento, não errado.
- **Monolito modular.** Uma base de código (`apps/api`) com três processos: HTTP, WebSocket e worker.
- **Todo efeito colateral é idempotente.** Checkout, webhooks, emissão de ingresso e reembolso podem se repetir sem duplicar nada.
- **Dinheiro em centavos, datas em UTC**, exibidas no fuso do evento.

| Problema                                  | Solução                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| Milhares abrindo a venda no mesmo segundo | Fila virtual (sorted set no Redis) com token de admissão assinado        |
| Disputa pelos últimos ingressos           | `UPDATE` condicional atômico no Postgres (`held + sold + n <= quantity`) |
| Reserva que nunca foi paga                | O pedido expira sozinho e o worker devolve o estoque                     |
| Clique duplo / pagamento duplicado        | `Idempotency-Key` em toda mutação, repassada ao Stripe                   |
| Webhook perdido ou repetido               | Deduplicação pelo id do evento + reconciliação periódica com o Stripe    |
| "Salvei no banco, mas a fila falhou"      | Transactional outbox                                                     |
| Pix pago depois da reserva expirar        | Realoca se ainda houver estoque; senão, reembolso automático             |

**Multi-empresa:** banco compartilhado com `organization_id` em toda tabela da empresa. Toda transação roda com o papel `app_api` (sem `BYPASSRLS`) e `SET LOCAL app.organization_id`, então o **RLS** é a segunda barreira depois dos guards da API. Papéis: `owner`, `admin`, `finance`, `operator`.

## Supabase

Usamos só o **Auth** e o **Postgres**. Toda regra de negócio fica na API.

- As tabelas ficam no schema **`app`**, fora da Data API (PostgREST), sem acesso para `anon`, `authenticated` e `service_role`. No Table Editor, troque o seletor de `public` para `app`. Cada tabela, coluna e tipo tem uma descrição em português.
- A API conecta pelo pooler em modo transaction (porta 6543, `prepare: false`); as migrations, pelo modo session (5432). Nunca pela conexão direta `db.<ref>.supabase.co`, que só tem IPv6.
- Schema em `packages/db/src/schema/*.ts`, SQL versionado em `packages/db/drizzle/`.

## Segurança e LGPD

- **CPF** criptografado (AES-256-GCM), buscado por HMAC e sempre mascarado nas respostas.
- **QR do ingresso** assinado e rotativo (muda a cada 30 s).
- **Aceite registrado:** Termos de Uso e Política de Privacidade separados do marketing (opcional, desmarcado). A tabela `app.user_consents` só recebe inserções e guarda finalidade, versão, origem e data. Uma nova versão dos termos leva todo mundo de volta à tela de aceite, e a API recusa compra e criação de empresa sem o aceite vigente.
- **Portabilidade:** `GET /v1/me/data-export` devolve tudo o que guardamos sobre a pessoa.
- **Exclusão de conta:** `POST /v1/me/deletion` anonimiza os dados pessoais e mantém pedidos e pagamentos (exigência fiscal). Bloqueia enquanto houver empresa sem outro proprietário, ingresso futuro, pagamento pendente ou reembolso em andamento.
- Os textos legais (`packages/brand/src/legal-documents.ts`) são um modelo: antes de produção, revisar com um advogado e preencher os dados da empresa.

---

## Como rodar

**Pré-requisitos:** Node.js ≥ 22.22, pnpm, Docker Desktop, um projeto Supabase, uma conta Stripe em modo teste, Stripe CLI e Expo Go (ou emulador).

```bash
pnpm install
cp .env.example .env        # chaves do Supabase e do Stripe; cada variável está explicada no arquivo
pnpm infra:up               # Redis local
pnpm db:migrate             # aplica as migrations no banco de DATABASE_DIRECT_URL
pnpm dev                    # API (http + worker), painel e Expo
```

| O quê   | Endereço                   |
| ------- | -------------------------- |
| API     | http://localhost:3333      |
| Swagger | http://localhost:3333/docs |
| Painel  | http://localhost:3000      |
| Expo    | http://localhost:8081      |

Todos os endpoints estão documentados e testáveis no Swagger (botão **Authorize** com um access token do Supabase).

**Pagamentos locais:** encaminhe os webhooks e copie o `whsec_…` impresso para `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:3333/v1/webhooks/stripe
```

Depois, crie e publique um evento no painel, complete o perfil no app e pague com o cartão `4242 4242 4242 4242` (qualquer data futura e CVC) ou Pix.

| Comando                                        | O que faz                                               |
| ---------------------------------------------- | ------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:api`                    | Tudo em modo watch / só a API                           |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` | Qualidade de código                                     |
| `pnpm test` / `pnpm test:integration`          | Testes unitários / integração (sobe Postgres e Redis)   |
| `pnpm db:generate` / `pnpm db:migrate`         | Gera migration a partir do schema / aplica as pendentes |
| `pnpm infra:up:obs`                            | Redis + stack Grafana (OTLP em 4317/4318)               |

**Observações**

- Há um único `.env`, na raiz; app e painel carregam esse arquivo.
- A **confirmação de e-mail está desligada** no Supabase por falta de SMTP próprio. As linhas estão comentadas em `apps/dashboard/src/app/entrar/actions.ts` e `apps/mobile/src/app/entrar.tsx` (busque "confirmação de e-mail"). O plano é trocar o link por código OTP.
- No celular físico, a API precisa estar na mesma rede; o app usa o IP da máquina do Metro (ou `EXPO_PUBLIC_API_URL`).
- O cartão usa o PaymentSheet do Stripe, que funciona no Expo Go; a versão web do app (`localhost:8081`) serve só para pré-visualização e precisa de `CORS_ORIGINS=http://localhost:8081` no `.env`.

## Convenções

- Conventional Commits; migrations nunca são editadas depois de aplicadas.
- Código e banco em **inglês**; documentação e interface em **português**.
- Toda tabela, coluna e tipo novo ganha uma descrição em português (`COMMENT ON`) na mesma migration; um teste de integração falha se faltar.
- Identidade visual "Credencial" (cores, fontes e formatação) em `packages/brand`; o painel repete os tokens no `@theme` do Tailwind.

## Roadmap

| Fase          | Entregas                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------- |
| 0–3 ✅        | Fundação, domínio base, venda (fila, reservas, cotas, Stripe, emissão), pós-venda (reembolsos) |
| 4 — Apps 🚧   | App do comprador e painel da empresa com o fluxo completo do MVP, LGPD                         |
| 5 — Hardening | Cenários k6, verificador de invariantes, testes de falha (Redis fora, webhook atrasado)        |
| 6+ — Evolução | Lugares marcados, app de portaria offline, financeiro/repasses, PDV, relatórios                |
