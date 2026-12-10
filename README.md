# MeuRolê

Plataforma de venda de ingressos **multi-empresa**, toda na web, feita para aguentar picos de venda (abertura de vendas, pré-vendas, shows esgotando em minutos) **sem vender o mesmo ingresso duas vezes**.

- **Comprador** (site): descobre eventos por cidade, categoria e data, salva favoritos, recebe sugestões, entra na fila, compra com Pix ou cartão, recebe a credencial com QR rotativo e pede reembolso.
- **Empresa** (painel, no mesmo site): cria eventos com flier, sessões, tipos de ingresso, lotes e pré-vendas, acompanha vendas, gerencia reembolsos e libera a entrada lendo o QR com a câmera.

> **Status:** Fase 4 (site) em andamento. A API está completa: domínio base, venda, pós-venda e portaria.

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
| Site       | Next.js 16 (App Router, Cache Components), Tailwind, Stripe Elements              |
| Imagens    | Supabase Storage (bucket público `event-covers`, escrito só pela API)             |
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

**Pré-requisitos:** Node.js ≥ 22.22, pnpm, Docker Desktop, um projeto Supabase, uma conta Stripe em modo teste, Stripe CLI.

```bash
pnpm install
cp .env.example .env        # chaves do Supabase e do Stripe; cada variável está explicada no arquivo
pnpm infra:up               # Redis local (opcional: sem REDIS_URL a API roda sem Redis)
pnpm db:migrate             # aplica as migrations no banco de DATABASE_DIRECT_URL
pnpm db:seed:demo           # opcional: empresas e eventos fictícios com flier (precisa de uma conta criada no site)
pnpm dev                    # API (http + worker) e site
```

| O quê   | Endereço                             |
| ------- | ------------------------------------ |
| API     | http://localhost:3333                |
| Swagger | http://localhost:3333/docs           |
| Site    | http://localhost:3000                |
| Painel  | http://localhost:3000/entrar/empresa |

Todos os endpoints estão documentados e testáveis no Swagger (botão **Authorize** com um access token do Supabase).

**Pagamentos locais:** encaminhe os webhooks e copie o `whsec_…` impresso para `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:3333/v1/webhooks/stripe
```

Depois, crie e publique um evento no painel (ou use a carga de demonstração), complete o perfil em **Conta** e pague com o cartão `4242 4242 4242 4242` (qualquer data futura e CVC) ou Pix.

| Comando                                         | O que faz                                                 |
| ----------------------------------------------- | --------------------------------------------------------- |
| `pnpm dev` / `pnpm dev:api`                     | Tudo em modo watch / só a API                             |
| `pnpm lint` / `pnpm typecheck` / `pnpm format`  | Qualidade de código                                       |
| `pnpm test` / `pnpm test:integration`           | Testes unitários / integração (sobe Postgres e Redis)     |
| `pnpm db:generate` / `pnpm db:migrate`          | Gera migration a partir do schema / aplica as pendentes   |
| `pnpm db:seed:demo` (`-- --reset` para recriar) | 6 empresas e 32 eventos fictícios em 5 cidades, com flier |
| `pnpm infra:up:obs`                             | Redis + stack Grafana (OTLP em 4317/4318)                 |

**Observações**

- Há um único `.env`, na raiz; API e site carregam esse arquivo.
- O Redis é opcional. Sem `REDIS_URL`, o processo HTTP roda sozinho as rotinas do worker (relay do outbox, fila, expiração, reconciliação), entrega os eventos de domínio no próprio processo e guarda a fila virtual em memória; o portão de estoque fica desligado e tudo vai ao Postgres. Nesse modo use uma instância só da API, e o `/health/ready` reporta `redis: "disabled"`.
- Fliers vão para o Supabase Storage pela API: defina `SUPABASE_SECRET_KEY` (sb_secret_…) no `.env`. Ela nunca vai para o navegador.
- A **confirmação de e-mail está desligada** no Supabase por falta de SMTP próprio. As linhas estão comentadas em `apps/web/src/app/entrar/actions.ts` (busque "confirmação de e-mail"). O plano é trocar o link por código OTP.
- A portaria usa a câmera do navegador, que só abre em `localhost` ou HTTPS. Para testar no celular pela rede local, rode o site com `next dev --experimental-https`.
- Login do comprador em `/entrar`; login da empresa em `/entrar/empresa`. É a mesma conta: o painel só aparece para quem participa de uma empresa, e cada área segue o papel (dono, admin, financeiro, operador), igual à API e ao RLS.

## Convenções

- Conventional Commits; migrations nunca são editadas depois de aplicadas.
- Código e banco em **inglês**; documentação e interface em **português**.
- Toda tabela, coluna e tipo novo ganha uma descrição em português (`COMMENT ON`) na mesma migration; um teste de integração falha se faltar.
- Identidade visual "Credencial" (cores, fontes e formatação) em `packages/brand`; o site repete os tokens no `@theme` do Tailwind.

## Roadmap

| Fase          | Entregas                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------- |
| 0–3 ✅        | Fundação, domínio base, venda (fila, reservas, cotas, Stripe, emissão), pós-venda (reembolsos) |
| 4 — Site 🚧   | Site do comprador e painel da empresa com o fluxo completo do MVP, portaria por QR, LGPD       |
| 5 — Hardening | Cenários k6, verificador de invariantes, testes de falha (Redis fora, webhook atrasado)        |
| 6+ — Evolução | Lugares marcados, portaria offline, financeiro/repasses, PDV, relatórios                       |
