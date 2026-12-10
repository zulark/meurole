# MeuRolê

Plataforma de venda de ingressos **multi-empresa**, **mobile-first**, construída para aguentar **picos de venda com alta concorrência** (abertura de vendas, pré-vendas, shows esgotando em minutos) sem vender o mesmo lugar duas vezes.

> **Status:** Fase 4 em andamento: painel da empresa (Next.js) e app do comprador (Expo) com o fluxo do MVP (criar evento, publicar, comprar com Pix ou cartão, credencial com QR rotativo, reembolso), na identidade visual "Credencial". API completa: domínio base (Fase 1), venda (Fase 2) e pós-venda (Fase 3).

---

## Sumário

1. [Visão do produto](#1-visão-do-produto)
2. [Escopo: MVP e fases seguintes](#2-escopo-mvp-e-fases-seguintes)
3. [Princípios de arquitetura](#3-princípios-de-arquitetura)
4. [Stack](#4-stack)
5. [Visão geral da arquitetura](#5-visão-geral-da-arquitetura)
   - [Diagramas do sistema](#diagramas-do-sistema): arquitetura, casos de uso, DER, sequências e estados
6. [Concorrência e carga — resumo](#6-concorrência-e-carga--resumo)
7. [Multi-tenancy](#7-multi-tenancy)
8. [Supabase: como usamos (e como não usamos)](#8-supabase-como-usamos-e-como-não-usamos)
9. [Pagamentos (Stripe)](#9-pagamentos-stripe)
10. [Segurança e LGPD](#10-segurança-e-lgpd)
11. [Observabilidade](#11-observabilidade)
12. [Estratégia de testes e carga](#12-estratégia-de-testes-e-carga)
13. [Estrutura do monorepo](#13-estrutura-do-monorepo)
14. [Ambientes e infraestrutura](#14-ambientes-e-infraestrutura)
15. [Convenções do repositório](#15-convenções-do-repositório)
16. [Como rodar localmente](#16-como-rodar-localmente)
17. [Roadmap](#17-roadmap)
18. [Decisões em aberto](#18-decisões-em-aberto)
19. [Documentação detalhada](#19-documentação-detalhada)
20. [Identidade visual](#20-identidade-visual)

---

## 1. Visão do produto

Dois públicos, dois apps:

| Público                                      | Aplicação                | O que faz                                                                                                                          |
| -------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Comprador**                                | App mobile (iOS/Android) | Descobre eventos, entra na fila, escolhe ingressos, paga (Pix/cartão), recebe o ingresso no app (funciona offline), pede reembolso |
| **Empresa** (produtora, casa de show, arena) | Dashboard web            | Cria eventos/sessões, tipos de ingresso, lotes, pré-vendas, acompanha vendas, gerencia reembolsos e equipe                         |

Uma mesma pessoa pode comprar de várias empresas com a mesma conta. Uma empresa tem vários membros com papéis diferentes.

---

## 2. Escopo: MVP e fases seguintes

### MVP

| Módulo                        | Descrição                                                                                                         |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Empresas (tenants)**        | Cadastro de organização, membros, papéis (owner, admin, financeiro, operador)                                     |
| **Eventos e agendamento**     | Evento com uma ou mais **sessões** (datas/horários); abertura de vendas **agendada** por horário                  |
| **Tipos de ingresso e lotes** | Setores/tipos, lotes com virada automática (por data ou por esgotamento), inteira/meia-entrada                    |
| **Pré-venda**                 | Janelas de venda restritas: por código, por lista (CPF/e-mail) ou por público específico                          |
| **Estoque e reservas**        | Estoque por quantidade (por lote), reserva temporária (hold) com expiração, cota de meia-entrada e limite por CPF |
| **Fila virtual**              | Sala de espera para eventos de alta demanda, com admissão controlada                                              |
| **Checkout**                  | Stripe (Pix + cartão), idempotente, com expiração alinhada ao hold                                                |
| **Emissão de ingressos**      | Ingresso nominal com QR assinado e rotativo, disponível offline no app                                            |
| **Reembolso**                 | Total ou parcial, com política configurável por evento                                                            |

### Pós-MVP

- **Mapas e lugares marcados:** locais com mapa versionado (setores, fileiras, assentos, camarotes), seleção de assentos com status ao vivo. O desenho técnico já está em [`docs/architecture.md`](./docs/architecture.md#3-holds-de-assentos-marcados)

- **Validação de ingressos:** app de portaria (modo staff do app mobile), validação offline com sincronização, anti-duplicidade entre portões
- **Financeiro/contabilidade:** repasses, conciliação com o Stripe, relatórios por evento, taxas, exportação contábil
- **Estoque e PDV de produtos:** bar/merch, cashless, controle de estoque por evento
- **Transferência e revenda oficial de ingressos**
- **Relatórios e analytics**

---

## 3. Princípios de arquitetura

1. **O Postgres garante a correção, o Redis protege o Postgres.** Nenhuma garantia de negócio (não vender duas vezes, não passar da capacidade) depende do Redis. Se o Redis cair, o sistema fica mais lento, mas não fica errado.
2. **Monolito modular, não microserviços.** Um único deploy da API, organizado em módulos com fronteiras claras (`catalog`, `inventory`, `checkout`, `payments`, `ticketing`…). Processos separados só onde o perfil de carga é diferente (HTTP × workers).
3. **API stateless e escalável horizontalmente.** Nenhum estado de sessão em memória; tudo que precisa ser compartilhado fica no Redis ou no Postgres.
4. **Todo efeito colateral é idempotente.** Checkout, webhooks, emissão de ingresso e reembolso podem ser repetidos sem duplicar nada.
5. **Consistência eventual só onde é aceitável.** A disponibilidade exibida pode estar 1 s atrasada; o pedido e o pagamento nunca.
6. **Mensuração antes de otimização.** Cada decisão de performance é validada com teste de carga (k6) e métricas, não com suposição.
7. **Valores monetários em centavos (inteiros), datas em UTC**, com o fuso exibido conforme o local do evento.

---

## 4. Stack

| Camada                 | Tecnologia                                                                 | Justificativa                                                                      |
| ---------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Linguagem              | **TypeScript 6.0** em tudo (ESM)                                           | Uma linguagem do app ao banco; tipos compartilhados                                |
| Monorepo               | **pnpm workspaces + Turborepo**                                            | Build/test incrementais, pacotes compartilhados                                    |
| API                    | **NestJS 12** com adapter **Fastify**                                      | Módulos e injeção de dependência para um domínio grande; Fastify para throughput   |
| Documentação da API    | **Swagger / OpenAPI** gerado dos schemas Zod                               | Endpoints visíveis e testáveis em `/docs`, sempre iguais ao contrato real          |
| Acesso ao banco        | **Drizzle ORM** + SQL explícito                                            | Controle total de locks (`FOR UPDATE`, `SKIP LOCKED`), CTEs e updates condicionais |
| Driver Postgres        | **postgres.js**                                                            | Rápido; compatível com pooler em modo transaction (`prepare: false`)               |
| Banco                  | **Postgres (Supabase)**                                                    | Fonte da verdade; constraints garantem a integridade                               |
| Auth                   | **Supabase Auth** (e-mail, OAuth Google/Apple)                             | A API só valida o JWT localmente via JWKS                                          |
| Cache / filas / locks  | **Redis** (compatível: Valkey)                                             | Fila virtual, rate limit, cache do catálogo, pub/sub, jobs                         |
| Jobs                   | **BullMQ**                                                                 | Expiração de holds, emissão de ingressos, outbox, e-mails, reconciliação           |
| Tempo real             | **WebSocket (Socket.IO + Redis adapter)**                                  | Posição na fila e disponibilidade ao vivo, com várias instâncias                   |
| Contratos              | **Zod** → OpenAPI → client tipado                                          | Uma definição de schema usada pela API, pelo app e pelo dashboard                  |
| App do comprador       | **Expo SDK 58 (React Native) + Expo Router**                               | iOS/Android com uma base; push, câmera (validação futura), armazenamento seguro    |
| Mapa no app (pós-MVP)  | **react-native-svg** (avaliar **Skia** para mapas muito grandes)           | Renderização vetorial com zoom/pan                                                 |
| Estado/requests no app | **TanStack Query**                                                         | Cache, retry, refetch, modo offline                                                |
| Dashboard              | **Next.js 16 (App Router)** + Tailwind + shadcn/ui                         | Produtividade; gestão de eventos; relatórios                                       |
| Pagamentos             | **Stripe** (Pix + cartão; Connect para split)                              | Ver [`docs/payments-stripe.md`](./docs/payments-stripe.md)                         |
| Testes                 | **Vitest**, **Testcontainers**, **k6**                                     | Testes de concorrência com Postgres/Redis reais; teste de carga                    |
| Observabilidade        | **OpenTelemetry**, **Pino**, **Prometheus/Grafana/Loki/Tempo**, **Sentry** | Traces de ponta a ponta, métricas de negócio                                       |
| CI                     | **GitHub Actions**                                                         | Lint, typecheck, testes, build de imagens                                          |
| Empacotamento          | **Docker**                                                                 | API e workers como containers; provedor de deploy intercambiável                   |
| Build mobile           | **EAS Build / EAS Update**                                                 | Builds na nuvem e atualizações OTA                                                 |

As decisões, com alternativas consideradas, estão em [`docs/decisions.md`](./docs/decisions.md).

---

## 5. Visão geral da arquitetura

```mermaid
flowchart LR
    subgraph Clientes
        M[App Expo<br/>comprador]
        D[Dashboard Next.js<br/>empresa]
    end

    subgraph Borda
        CDN[CDN<br/>assets e catálogo]
    end

    subgraph Backend
        API[API HTTP<br/>NestJS + Fastify<br/>N instâncias]
        WS[Gateway WebSocket<br/>Socket.IO]
        W[Workers<br/>BullMQ]
    end

    subgraph Dados
        R[(Redis<br/>fila, cache, locks,<br/>pub/sub, jobs)]
        PG[(Postgres<br/>Supabase<br/>fonte da verdade)]
    end

    subgraph Externos
        SA[Supabase Auth]
        ST[Stripe]
        EM[E-mail / Push]
    end

    M -->|HTTPS + JWT| API
    D -->|HTTPS + JWT| API
    M <-->|WS| WS
    M --> CDN
    M -->|login| SA
    D -->|login| SA
    API -->|JWKS cacheado| SA
    API --> R
    API -->|pooler transaction| PG
    WS <--> R
    W --> R
    W --> PG
    API -->|PaymentIntent| ST
    ST -->|webhooks| API
    W --> EM
    W -->|reconciliação| ST
```

**Processos implantados**

| Processo     | Responsabilidade                                                       | Escala por           |
| ------------ | ---------------------------------------------------------------------- | -------------------- |
| `api-http`   | REST da API (comprador + empresa + webhooks)                           | CPU / req/s          |
| `api-ws`     | WebSocket: posição na fila, disponibilidade ao vivo                    | Conexões abertas     |
| `api-worker` | Filas BullMQ: holds expirados, outbox, emissão, e-mails, reconciliação | Profundidade da fila |

Os três saem **da mesma base de código** (`apps/api`), com entrypoints diferentes.

**Módulos da API**

```
identity     → usuários, perfis, vínculo com auth.users
organizations→ tenants, membros, papéis, convites
catalog      → eventos, sessões, tipos de ingresso, lotes, janelas de venda/pré-venda
queue        → sala de espera virtual, tokens de admissão
inventory    → holds por lote, capacidade, cotas (meia-entrada, limite por CPF)
checkout     → pedidos, máquina de estados, idempotência
payments     → integração Stripe, webhooks, reconciliação
ticketing    → emissão, QR assinado, carteira do usuário
refunds      → políticas, solicitações, execução
notifications→ e-mail, push
platform     → outbox, auditoria, feature flags, health
```

Os módulos se comunicam por **serviços públicos** (chamadas diretas dentro do processo) ou por **eventos de domínio** via outbox. Um módulo nunca acessa as tabelas de outro diretamente.

### Diagramas do sistema

Desenhados a partir do código e do schema atuais (fases 1–4). As fontes ficam em [`diagrams/`](./diagrams) (`.mmd`) e as imagens são geradas com o [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli): `npx @mermaid-js/mermaid-cli -b white -i diagrams/<nome>.mmd -o diagrams/<nome>.svg`.

#### Arquitetura

![Arquitetura do MeuRolê](./diagrams/architecture.svg)

#### Casos de uso

![Casos de uso](./diagrams/use-cases.svg)

#### Modelo de dados (DER)

Empresas, equipe e catálogo:

![DER de empresas e catálogo](./diagrams/er-organizations-catalog.svg)

Venda, pagamentos, ingressos e reembolsos (as entidades do catálogo aparecem só com a chave):

![DER de venda e reembolsos](./diagrams/er-sales-refunds.svg)

#### Sequência: compra, pagamento e emissão

![Sequência da compra](./diagrams/sequence-purchase.svg)

#### Sequência: reembolso

![Sequência do reembolso](./diagrams/sequence-refund.svg)

#### Máquinas de estado

| Pedido                                           | Pagamento                                             | Reembolso                                            |
| ------------------------------------------------ | ----------------------------------------------------- | ---------------------------------------------------- |
| ![Estados do pedido](./diagrams/state-order.svg) | ![Estados do pagamento](./diagrams/state-payment.svg) | ![Estados do reembolso](./diagrams/state-refund.svg) |

---

## 6. Concorrência e carga — resumo

O detalhamento completo (sequências, SQL, scripts Lua) está em [`docs/architecture.md`](./docs/architecture.md).

| Problema                                        | Solução                                                                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 50 mil pessoas abrindo a venda no mesmo segundo | **Fila virtual** (Redis sorted set) libera N usuários/min com token de admissão assinado                              |
| Bots e abuso                                    | Rate limit (janela deslizante no Redis) por usuário/IP/CPF, Turnstile na entrada da fila, limite de ingressos por CPF |
| Milhares disputando os últimos ingressos        | `UPDATE` condicional atômico no Postgres (`held + sold + n <= quantidade`); o Redis apenas filtra antes               |
| Hold que nunca foi pago                         | Job de expiração devolve o estoque (lotes com `SKIP LOCKED`)                                                          |
| Contador de pista virando gargalo de lock       | Portão atômico no Redis (Lua) + update condicional no Postgres; contadores fragmentados se o k6 mostrar necessidade   |
| Pagamento duplicado / clique duplo              | `Idempotency-Key` em toda mutação do checkout, também repassada ao Stripe                                             |
| Webhook perdido ou repetido                     | Tabela de eventos processados (deduplicação) + job de reconciliação com o Stripe                                      |
| "Salvei no banco mas a fila falhou"             | **Transactional outbox**                                                                                              |
| Pix pago depois do hold expirar                 | Realoca se ainda houver estoque; senão, reembolso automático                                                          |
| Leitura de catálogo em massa                    | Cache no Redis + CDN; o caminho de escrita é isolado                                                                  |

**A prova:** um cenário k6 "20 mil usuários disputando 5 mil ingressos" e um **verificador de invariantes** rodado depois de cada teste: zero overselling, zero ingresso duplicado, soma dos pagamentos = soma dos pedidos pagos. Os resultados vão para [`docs/load-testing.md`](./docs/load-testing.md).

---

## 7. Multi-tenancy

- **Modelo:** banco e schema compartilhados, com `organization_id` em toda tabela pertencente a uma empresa.
- **Defesa em camadas:**
  1. A camada de repositório sempre filtra pelo tenant do contexto da requisição.
  2. **RLS no Postgres** como segunda barreira: a API abre cada transação com `SET LOCAL app.organization_id = '…'`, e as policies comparam com esse valor. Funciona com o pooler em modo transaction porque `SET LOCAL` vale só para a transação.
  3. Toda transação roda com o **papel `app_api`** (ou `app_worker` nos jobs), que não é dono das tabelas nem tem `BYPASSRLS`. A API conecta com o usuário do pooler e faz `SET LOCAL ROLE` no início de cada transação, via `DbService.transaction()`. As migrations rodam com o papel dono. Em produção, a evolução é um usuário de login dedicado (ver [decisões em aberto](#18-decisões-em-aberto)).
- **Lado do comprador** não tem tenant: o usuário é global e compra de várias empresas. Pedidos e ingressos carregam o `organization_id` do evento.
- **Locais (venues)** pertencem a uma empresa, com a opção futura de locais "públicos" compartilhados.
- **Papéis:** `owner`, `admin`, `finance`, `operator`, `staff` (portaria, pós-MVP). As permissões são checadas por guard na API.

---

## 8. Supabase: como usamos (e como não usamos)

**Usamos:** Supabase Auth (cadastro, login, OAuth, JWT) e o Postgres gerenciado.

**Não usamos:** PostgREST/Data API, Realtime, Storage e Edge Functions. Toda regra de negócio fica na nossa API.

Cuidados obrigatórios:

| Cuidado                                                                                                 | Por quê                                                             |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Desabilitar a Data API** (ou não expor nosso schema `app`) e revogar grants de `anon`/`authenticated` | Caso contrário, a anon key pública dá acesso direto às tabelas      |
| Tabelas da aplicação no schema **`app`**                                                                | Separação clara de `auth`, `public` e `storage`                     |
| API conecta via **Supavisor em modo transaction (porta 6543)** com `prepare: false`                     | Muitas instâncias sem estourar o limite de conexões                 |
| Migrations e `LISTEN/NOTIFY` via **conexão direta/session**                                             | Precisam de sessão persistente                                      |
| **Pool pequeno por instância** (ex.: 5–10)                                                              | O limite de conexões do plano é o teto real; o Redis absorve o pico |
| JWT validado **localmente via JWKS** (chaves assimétricas), com cache                                   | Zero chamadas ao Supabase por requisição                            |
| Tabela `app.users` vinculada a `auth.users(id)`                                                         | Dados de perfil (nome, CPF, telefone) ficam no nosso domínio        |
| Teste de carga pesado contra Postgres local/dedicado                                                    | O plano free do Supabase vai limitar e mascarar os resultados       |
| Desenvolvimento contra o **projeto Supabase de dev**; testes com **Testcontainers** (Postgres 17)       | Auth real no dev; testes isolados, reproduzíveis e sem rede         |
| Conexão sempre pelo **pooler** (`*.pooler.supabase.com`), nunca por `db.<ref>.supabase.co`              | A conexão direta do Supabase só tem IPv6, que muitas redes não têm  |

---

## 9. Pagamentos (Stripe)

Resumo (o guia completo está em [`docs/payments-stripe.md`](./docs/payments-stripe.md)):

- **PaymentIntents** com `Idempotency-Key`, métodos **Pix** e **cartão**.
- A expiração do Pix (`expires_after_seconds`) é **menor** que a do hold.
- **Webhooks** (`payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`…) verificados por assinatura, deduplicados e processados de forma assíncrona.
- **Stripe Connect** para multi-empresa: cada empresa é uma conta conectada; a plataforma fica com a taxa via `application_fee_amount`.
- **Reconciliação** periódica com a API do Stripe para cobrir webhooks perdidos.
- A integração fica atrás de uma interface `PaymentProvider`, para permitir outro gateway no futuro.

---

## 10. Segurança e LGPD

- JWT curto + refresh (Supabase), validado em toda rota; checagem de papel/tenant via guards.
- Rate limiting global e por rota sensível; Turnstile na fila e no cadastro.
- Webhooks com verificação de assinatura; segredos só por variáveis de ambiente (nunca no repo).
- **QR do ingresso** assinado (Ed25519) e rotativo; a chave privada fica só no servidor; a validação pode ser feita offline com a chave pública.
- **LGPD:**
  - **Cadastro com finalidade:** cada campo diz para que serve. O CPF identifica o titular e permite meia-entrada e limites por pessoa; a data de nascimento (só no app) atende à classificação etária; o celular serve para avisos do pedido.
  - **Aceite registrado:** Termos de Uso e Política de Privacidade são aceitos separadamente do consentimento de marketing, que é opcional e vem desmarcado.
  - **Prova de aceite:** a tabela `app.user_consents` só recebe inserções. Guarda finalidade, versão, decisão, origem (painel ou app) e data. Retirar o marketing é uma nova linha, e o histórico aparece para a pessoa em Minha conta.
  - **Novo aceite a cada versão:** a versão vigente fica em `packages/contracts/src/legal.ts`. Ao subir a versão, painel e app levam quem aceitou a anterior para a tela de aceite antes de continuar.
  - **Textos únicos:** os termos e a política ficam em `packages/brand/src/legal-documents.ts`, os mesmos no painel (`/termos`, `/privacidade`) e no app. São um modelo: antes de produção, revisar com um advogado e preencher razão social, CNPJ e o e-mail do encarregado (`legalContact`).
  - **Proteção do CPF:** criptografado, mascarado em respostas e logs.
  - **Pendente:** exportação dos dados (portabilidade) e exclusão/anonimização de conta pelo próprio app; hoje esses pedidos vão por e-mail ao encarregado.
- **Log de auditoria** para ações administrativas (alterar preço, reembolsar, mudar papel).
- Dependências verificadas no CI (audit + Dependabot).

---

## 11. Observabilidade

- **Traces** (OpenTelemetry) do app até o banco: uma compra é rastreável de ponta a ponta.
- **Logs estruturados** (Pino, JSON) com `request_id`, `user_id`, `organization_id` e `order_id`.
- **Métricas técnicas:** latência p50/p95/p99 por rota, erros, conexões do pool, profundidade das filas, uso do Redis.
- **Métricas de negócio:** holds/s, conversão hold → pago, tamanho da fila virtual, tempo médio na fila, holds expirados, pagamentos pendentes.
- **Job verificador de invariantes** em produção (overselling = alerta crítico).
- Local: stack Grafana via docker-compose (profile opcional). Produção: Grafana Cloud ou equivalente + Sentry.

---

## 12. Estratégia de testes e carga

| Nível            | Ferramenta                                           | Foco                                                                                             |
| ---------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Unitário         | Vitest                                               | Regras de domínio puras: virada de lote, política de reembolso, cota de meia, máquinas de estado |
| Integração       | Vitest + **Testcontainers** (Postgres + Redis reais) | Repositórios, transações, RLS, scripts Lua                                                       |
| **Concorrência** | Vitest + Testcontainers                              | N requisições paralelas pelos últimos ingressos → capacidade nunca ultrapassada                  |
| Contrato         | Schemas Zod/OpenAPI                                  | API e clients nunca divergem                                                                     |
| E2E API          | Supertest/Fastify inject                             | Fluxos completos: fila → hold → checkout → webhook → ingresso                                    |
| E2E mobile       | Maestro (avaliar)                                    | Fluxo de compra no app                                                                           |
| **Carga**        | **k6**                                               | Cenários de abertura de vendas, navegação e mistos + verificador de invariantes                  |

---

## 13. Estrutura do monorepo

```
meurole/
├── apps/
│   ├── api/                       # NestJS: entrypoints http e worker (ws na Fase 2)
│   │   ├── src/
│   │   │   ├── modules/           # domínio
│   │   │   │   ├── identity/      # /me, perfil, CPF criptografado
│   │   │   │   ├── organizations/ # empresas, membros, convites, guard de papel
│   │   │   │   ├── catalog/       # eventos, sessões, tipos, lotes, janelas, catálogo público
│   │   │   │   ├── sales/         # pedidos, reservas, pagamentos, webhooks, ingressos, worker
│   │   │   │   ├── payments/      # PaymentProvider (Stripe) desacoplado do domínio
│   │   │   │   ├── refunds/       # política, pedidos, aprovação, execução no Stripe, reconciliação
│   │   │   │   └── waiting-room/  # fila virtual no Redis + token de admissão
│   │   │   ├── platform/          # infraestrutura transversal
│   │   │   │   ├── auth/          # guard global JWT (JWKS do Supabase), @Public, @CurrentUser
│   │   │   │   ├── config/        # variáveis de ambiente validadas com Zod
│   │   │   │   ├── db/            # DbService.transaction() com papel + tenant (RLS)
│   │   │   │   ├── errors/        # DomainError (código + status) e erros do Postgres
│   │   │   │   ├── health/        # /health/live e /health/ready
│   │   │   │   ├── idempotency/   # @Idempotent() + Idempotency-Key
│   │   │   │   ├── http/          # filtro de erros, request id, Swagger, pipe Zod
│   │   │   │   ├── logging/       # Pino estruturado
│   │   │   │   ├── outbox/        # eventos de domínio, relay e publicador
│   │   │   │   ├── observability/ # OpenTelemetry (traces + métricas via OTLP)
│   │   │   │   ├── queue/         # BullMQ
│   │   │   │   ├── redis/
│   │   │   │   ├── security/      # AES-256-GCM + HMAC para dados pessoais
│   │   │   │   └── text/          # slugs
│   │   │   ├── main.http.ts
│   │   │   └── main.worker.ts
│   │   └── test/                  # integração com Testcontainers
│   ├── mobile/                    # Expo Router (comprador; modo staff no pós-MVP)
│   │   └── src/
│   │       ├── app/               # telas: (tabs) explorar/ingressos/conta, evento, pedido, ingresso, entrar
│   │       ├── components/        # credencial com QR rotativo, cards, campos, botões
│   │       ├── lib/               # Supabase Auth, client da API, checkout com fila, Stripe
│   │       └── theme/             # fontes carregadas (Bricolage Grotesque, Geist, Geist Mono)
│   └── dashboard/                 # Next.js 16 (empresa), Server Components + Server Actions
│       └── src/
│           ├── app/               # entrar, empresas, o/[organizationId]/eventos e reembolsos
│           ├── components/        # controles de formulário, status, data grande
│           ├── lib/               # sessão Supabase em cookie, client da API no servidor
│           └── proxy.ts           # renova a sessão e manda para /entrar quem não entrou
├── packages/
│   ├── api-client/                # client tipado gerado do OpenAPI (openapi.json versionado)
│   ├── brand/                     # identidade visual: cores, fontes, raios, movimento, formatação pt-BR e textos de status
│   ├── contracts/                 # schemas Zod compartilhados (API, app, dashboard)
│   ├── db/                        # schema Drizzle, migrations SQL, papéis e RLS
│   └── config/                    # tsconfig e ESLint compartilhados
├── infra/
│   ├── compose/                   # docker-compose (Redis, observabilidade)
│   └── k6/                        # cenários de carga (Fase 4)
├── docs/                          # arquitetura, modelo de dados, decisões, guias
└── .github/workflows/             # CI
```

Pacotes previstos que serão criados quando forem necessários: `packages/seatmap` (formato do mapa, pós-MVP), `packages/domain-utils` (regras de domínio puras compartilhadas; a formatação de dinheiro e datas já está em `packages/brand`) e `infra/docker` (Dockerfiles, antes do primeiro deploy).

---

## 14. Ambientes e infraestrutura

| Ambiente     | Banco/Auth                            | Redis                           | API                                         | Dashboard        | Mobile               |
| ------------ | ------------------------------------- | ------------------------------- | ------------------------------------------- | ---------------- | -------------------- |
| **local**    | Projeto Supabase de dev (via pooler)  | Docker                          | `pnpm dev`                                  | `pnpm dev`       | Expo Go / dev client |
| **staging**  | Projeto Supabase de staging           | Redis gerenciado                | Containers                                  | Vercel (preview) | EAS (canal preview)  |
| **produção** | Projeto Supabase (região `sa-east-1`) | Redis gerenciado (mesma região) | Containers, ≥ 2 instâncias de cada processo | Vercel           | Lojas + EAS Update   |

- A API e o Redis devem ficar **na mesma região do banco** (São Paulo), porque a latência entre eles domina o tempo do checkout.
- O provedor de containers fica em aberto (ver [decisões em aberto](#18-decisões-em-aberto)); como tudo é Docker, a troca é barata.
- Redis com **persistência AOF** e `maxmemory-policy noeviction` (o BullMQ exige; perder jobs não é aceitável).

---

## 15. Convenções do repositório

- **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`…).
- **Trunk-based:** branches curtas a partir de `main`, merge via PR com CI verde.
- **CI em todo PR:** lint → typecheck → testes unitários → testes de integração (Testcontainers) → build.
- **Migrations** versionadas e revisadas no PR; nunca editar uma migration já aplicada.
- **ADRs:** toda decisão estrutural nova entra em [`docs/decisions.md`](./docs/decisions.md).
- Nomes de código e banco em **inglês**; documentação e UI em **português**.

---

## 16. Como rodar localmente

### Pré-requisitos

- Node.js **≥ 22.22** (ver `.nvmrc`)
- **pnpm** (`npm i -g pnpm`)
- Docker Desktop (Redis local e testes de integração)
- Um projeto Supabase (Auth + Postgres) e uma conta Stripe em modo teste
- Stripe CLI (`winget install Stripe.StripeCli`) — só a partir da Fase 2, para webhooks locais
- Expo Go no celular, ou emulador Android/iOS

### Primeira vez

```bash
pnpm install
cp .env.example .env        # preencher com as chaves do Supabase e do Stripe
pnpm infra:up               # Redis local
pnpm db:migrate             # aplica as migrations no banco de DATABASE_DIRECT_URL
pnpm dev                    # API (http + worker), dashboard e Expo
```

### Endereços locais

| O quê                | Endereço                           |
| -------------------- | ---------------------------------- |
| API                  | http://localhost:3333              |
| Swagger (testar API) | http://localhost:3333/docs         |
| OpenAPI (JSON)       | http://localhost:3333/docs/json    |
| Health               | http://localhost:3333/health/ready |
| Dashboard            | http://localhost:3000              |
| Expo (Metro)         | http://localhost:8081              |
| Grafana (opcional)   | http://localhost:3001              |

No Swagger, use o botão **Authorize** com um access token do Supabase Auth para testar rotas protegidas.

### Variáveis de ambiente

Todas estão documentadas em [`.env.example`](./.env.example). As principais:

| Variável                                                | Uso                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `DATABASE_URL`                                          | API: pooler do Supabase em **modo transaction** (porta 6543)                  |
| `DATABASE_DIRECT_URL`                                   | Migrations: pooler em **modo session** (porta 5432)                           |
| `SUPABASE_URL`                                          | Emissor dos JWT e endereço do JWKS                                            |
| `REDIS_URL`                                             | Redis (padrão `redis://localhost:6379`)                                       |
| `STRIPE_SECRET_KEY`                                     | Restricted key do Stripe (`rk_…`); a API recusa chaves `pk_`                  |
| `SWAGGER_ENABLED`                                       | Força o Swagger ligado/desligado (padrão: ligado fora de produção)            |
| `DATA_ENCRYPTION_KEY`                                   | Chave AES-256 (32 bytes, base64) que criptografa o CPF                        |
| `ADMISSION_TOKEN_SECRET`                                | Chave (32 bytes, base64) que assina o token de admissão da fila virtual       |
| `STRIPE_WEBHOOK_SECRET`                                 | `whsec_…` do Stripe CLI (dev) ou do endpoint (produção)                       |
| `ORDER_RESERVATION_SECONDS`                             | Tempo de reserva de um pedido aguardando pagamento (padrão 600)               |
| `DATA_HASH_KEY`                                         | Chave HMAC (32 bytes, base64) para busca/unicidade de CPF e códigos           |
| `OTEL_EXPORTER_OTLP_ENDPOINT`                           | Liga o OpenTelemetry (ex.: `http://localhost:4318` com o Grafana local)       |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` | App e dashboard: projeto Supabase e chave **publicável** (`sb_publishable_…`) |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`                    | App: chave publicável do Stripe (`pk_test_…`) para o PaymentSheet do cartão   |
| `EXPO_PUBLIC_API_URL`                                   | App: endereço da API (padrão: IP da máquina do Metro, porta 3333)             |
| `API_URL`                                               | Dashboard: endereço da API (padrão `http://localhost:3333`)                   |

### Endpoints da API

Documentação completa e testável em `/docs`. Rotas de empresa exigem ser membro (404 para quem não é, sem revelar se a empresa existe) e o papel indicado.

| Área                  | Rotas                                                                                                                                          | Papel                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Perfil                | `GET /v1/me`, `PUT /v1/me/profile`, `GET /v1/me/invites`, `POST /v1/invites/accept`                                                            | autenticado                                                    |
| Consentimentos (LGPD) | `POST /v1/me/consents` (aceite da versão vigente, marketing liga/desliga), `GET /v1/me/consents` (histórico); `GET /v1/me` traz `legal`        | autenticado                                                    |
| Empresas              | `POST/GET /v1/organizations`, `GET/PATCH /v1/organizations/:organizationId`                                                                    | leitura: membro; edição: owner/admin                           |
| Membros               | `GET/PATCH/DELETE …/members/:userId` (último owner é protegido)                                                                                | owner/admin (sair: qualquer um)                                |
| Convites              | `POST/GET/DELETE …/invites` (token aparece só na criação; aceite exige o mesmo e-mail)                                                         | owner/admin                                                    |
| Eventos               | `POST/GET/PATCH …/events`, `POST …/events/:eventId/publish` (valida a estrutura), `POST …/cancel`                                              | leitura: membro; edição: owner/admin                           |
| Estrutura             | `…/events/:eventId/sessions`, `…/sessions/:sessionId/ticket-types`, `…/ticket-types/:id/lots`, `…/sessions/:sessionId/sales-windows`           | owner/admin                                                    |
| Pré-venda             | `POST …/sales-windows/:id/access-codes`, `POST …/sales-windows/:id/access-list` (guardados só como hash)                                       | owner/admin                                                    |
| Fila virtual          | `POST/GET /v1/sessions/:sessionId/queue` (posição ou token de admissão)                                                                        | autenticado                                                    |
| Pedidos               | `POST /v1/orders` (Idempotency-Key; X-Admission-Token se houver fila), `GET /v1/orders/:orderId`, `GET /v1/me/orders`, `POST …/cancel`         | comprador                                                      |
| Pagamento             | `POST /v1/orders/:orderId/payments` `{ method: pix                                                                                             | card }`(Idempotency-Key): QR do Pix ou`clientSecret` do cartão | comprador |
| Ingressos             | `GET /v1/me/tickets`, `GET /v1/me/tickets/:ticketId`, `GET …/code` (QR que muda a cada 30 s)                                                   | comprador                                                      |
| Webhook               | `POST /v1/webhooks/stripe` (pagamentos e reembolsos; assinatura verificada, deduplicado pelo id do evento)                                     | Stripe                                                         |
| Reembolso             | `GET /v1/orders/:orderId/refund-quote`, `POST /v1/orders/:orderId/refunds` (Idempotency-Key; parcial com `orderItemIds`), `GET /v1/me/refunds` | comprador                                                      |
| Reembolsos da empresa | `GET /v1/organizations/:organizationId/refunds?status=`, `POST …/:refundId/approve`, `…/reject`, `…/retry`                                     | owner, admin, finance                                          |
| Catálogo público      | `GET /v1/catalog/events` (filtros e paginação), `GET /v1/catalog/events/:eventId` (lote vigente e disponibilidade)                             | público                                                        |

### Testando pagamentos localmente

1. Rode a API e o worker: `pnpm dev:api` (o worker processa outbox, expiração de pedidos e fila).
2. Encaminhe os webhooks do Stripe (modo teste) para a API e copie o `whsec_…` impresso para `STRIPE_WEBHOOK_SECRET` no `.env`:
   ```bash
   stripe listen --forward-to localhost:3333/v1/webhooks/stripe
   ```
3. Fluxo pelos apps: no dashboard, crie e publique um evento; no app, complete o perfil (nome e CPF) em **Conta**, escolha os ingressos e pague com cartão de teste (`4242 4242 4242 4242`, qualquer data futura e CVC) ou Pix. O webhook marca o pedido como pago, o worker emite os ingressos e a credencial aparece em **Ingressos**. O mesmo fluxo continua disponível pelo Swagger (`/docs`).
4. Reembolso: `GET /v1/orders/:id/refund-quote` mostra quanto volta; `POST /v1/orders/:id/refunds` pede. O endpoint do Stripe em produção precisa assinar os eventos `payment_intent.*` e `refund.*`; a chave restrita precisa de permissão de escrita em Refunds, sem exigência de aprovação humana (senão o reembolso fica `failed` com `approval_required`).

### Scripts

| Comando                                        | O que faz                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| `pnpm dev`                                     | Sobe tudo em modo watch                                             |
| `pnpm dev:api`                                 | Só a API (http + worker)                                            |
| `pnpm build`                                   | Build de todos os pacotes                                           |
| `pnpm lint` / `pnpm typecheck` / `pnpm format` | Qualidade de código                                                 |
| `pnpm test`                                    | Testes unitários                                                    |
| `pnpm test:integration`                        | Testes de integração (sobem Postgres 17 e Redis com Testcontainers) |
| `pnpm db:generate`                             | Gera migration a partir de mudanças no schema Drizzle               |
| `pnpm db:migrate`                              | Aplica as migrations pendentes                                      |
| `pnpm db:check`                                | Verifica se as migrations estão consistentes                        |
| `pnpm infra:up:obs`                            | Redis + Grafana/Tempo/Loki/Prometheus (OTLP em 4317/4318)           |
| `pnpm infra:down`                              | Derruba a infraestrutura local                                      |

### Observações

- O pnpm bloqueia scripts de instalação por padrão. Os pacotes liberados ou negados ficam em `allowBuilds`, no `pnpm-workspace.yaml`.
- Há um único `.env`, na raiz. O `apps/mobile/app.config.ts` e o `apps/dashboard/next.config.ts` carregam esse arquivo, porque Expo e Next só leem o `.env` da própria pasta.
- **Confirmação de e-mail está desligada no Supabase por enquanto**, porque o envio confiável exige SMTP próprio. As linhas que tratam dela estão comentadas em `apps/dashboard/src/app/entrar/actions.ts` e `apps/mobile/src/app/entrar.tsx`, marcadas com "confirmação de e-mail". Para religar: ative **Confirm email** no Supabase, descomente essas linhas e inclua `http://localhost:3000/auth/confirmar` nas Redirect URLs. O link entra e redireciona sozinho, desde que seja aberto no mesmo navegador do cadastro (PKCE). A evolução planejada é trocar o link por código (OTP) de 6 dígitos, quando houver SMTP próprio.
- **CNPJ obrigatório** no cadastro da empresa. A validação aceita o formato alfanumérico que a Receita emite desde julho de 2026 (`packages/contracts/src/cnpj.ts`).
- No celular físico, a API precisa estar acessível pela rede local (mesma Wi-Fi). O app usa o IP da máquina do Metro; se a API estiver em outro lugar, defina `EXPO_PUBLIC_API_URL`.
- O cartão usa o PaymentSheet do `@stripe/stripe-react-native`, que funciona no Expo Go. Apple Pay e Google Pay exigem development build.
- A versão web do app (`expo start --web`) serve só para pré-visualização; o cartão fica disponível apenas no app nativo. No navegador, libere a origem com `CORS_ORIGINS=http://localhost:8081`.
- Evite manter o repositório dentro de pastas sincronizadas (OneDrive, Dropbox): a sincronização do `node_modules` deixa instalação e build muito mais lentos.

---

## 17. Roadmap

| Fase                    | Entregas                                                                                                                                 | Critério de pronto                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **0 — Fundação** ✅     | Monorepo, CI, docker-compose, API com health/JWT/Swagger/observabilidade, worker BullMQ, migrations base, papéis + RLS, apps criados     | `pnpm dev` sobe tudo; CI verde; trace visível no Grafana (pendente de validação) |
| **1 — Domínio base** ✅ | Perfil do usuário, empresas/membros/convites, eventos, sessões, tipos de ingresso, lotes, janelas de venda (pré-venda), catálogo público | Empresa cria e publica um evento completo pela API                               |
| **2 — Venda** ✅        | Fila virtual, holds por lote, cotas (meia, CPF), checkout Stripe (Pix + cartão), webhooks, outbox, emissão de ingresso                   | Compra completa pela API, com testes de concorrência verdes                      |
| **3 — Pós-venda** ✅    | Reembolso (políticas, parcial), reconciliação com o Stripe                                                                               | Reembolso ponta a ponta refletido no Stripe e no estoque                         |
| **4 — Apps** 🚧         | App do comprador (Expo) e dashboard da empresa (Next.js) com os fluxos do MVP                                                            | Fluxo completo nos apps: criar evento → comprar → ver ingresso → reembolsar      |
| **5 — Hardening**       | Cenários k6, verificador de invariantes, tuning, testes de falha (Redis fora, webhook atrasado)                                          | Relatório de carga publicado com zero overselling                                |
| **6+ — Evolução**       | Mapas e lugares marcados, validação de ingressos (app staff offline), financeiro/repasses, estoque/PDV, relatórios                       | —                                                                                |

---

## 18. Decisões em aberto

| Tema                     | Opções                                                                                                              | Quando decidir                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Provedor de containers   | Fly.io, Railway, Render, AWS ECS (Fargate)                                                                          | Antes do primeiro deploy de staging (Fase 0/1) |
| Redis gerenciado         | Upstash (atenção: custo por comando com BullMQ), Redis Cloud, Redis do próprio provedor                             | Junto com o provedor                           |
| Stripe Connect no Brasil | Confirmar no dashboard do Stripe a disponibilidade e o tipo de conta conectada (Express/Standard) para contas BR    | Antes da Fase 2                                |
| Render do mapa no app    | react-native-svg × Skia                                                                                             | Quando os mapas entrarem (pós-MVP)             |
| E-mail transacional      | Resend, SES, Postmark (necessário para religar a confirmação de e-mail e passar a usar código OTP no lugar do link) | Antes de produção                              |
| Usuário de banco da API  | Hoje: usuário do pooler + `SET LOCAL ROLE app_api`. Evolução: usuário de login dedicado, sem acesso de dono         | Antes de produção                              |
| TypeScript 7 (nativo)    | Migrar quando `typescript-eslint` e o NestJS (decorators legados) suportarem                                        | Reavaliar a cada trimestre                     |

---

## 19. Documentação detalhada

| Documento                                              | Conteúdo                                                                                       |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./docs/architecture.md)       | Fluxos de compra, fila virtual, holds, máquinas de estado, outbox, tempo real, formato do mapa |
| [`docs/data-model.md`](./docs/data-model.md)           | Modelo de dados (ERD), constraints e índices críticos                                          |
| [`docs/payments-stripe.md`](./docs/payments-stripe.md) | Guia de integração com o Stripe: setup, Pix, Connect, webhooks, reembolsos                     |
| [`docs/decisions.md`](./docs/decisions.md)             | Registro de decisões de arquitetura (ADRs)                                                     |
| [`docs/load-testing.md`](./docs/load-testing.md)       | Cenários de carga, metas e resultados                                                          |

---

## 20. Identidade visual

**Conceito: credencial de backstage.** O ingresso é o crachá plastificado pendurado no cordão, que libera a entrada. A base é neutra e limpa, há uma única cor de palco e as datas aparecem como números grandes. A ideia é ser básico na estrutura e moderno nos detalhes, para servir a show, teatro ou congresso sem parecer de nicho.

| Token            | Cor       | Uso                                      |
| ---------------- | --------- | ---------------------------------------- |
| `camarim`        | `#F7F6F3` | Fundo                                    |
| `cracha`         | `#FFFFFF` | Cards e superfícies                      |
| `grafite`        | `#141416` | Texto e ações secundárias                |
| `holofote`       | `#FF5A1F` | Marca e ação principal (texto grafite)   |
| `holofoteEscuro` | `#C93F0C` | Laranja sobre fundo claro (texto, links) |
| `cortina`        | `#1F3D36` | Confirmação e capas                      |
| `nevoa`          | `#6B6A70` | Texto secundário                         |

- **Tipografia:** Bricolage Grotesque 800 (títulos, números e a marca `meurolê.` com o ponto laranja), Geist (interface) e Geist Mono (preços, lotes e códigos).
- **Elementos gráficos:** furo do cordão, data grande `17/01` com a barra laranja e faixa de setor `ACESSO · PISTA`.
- **Movimento:** preciso e curto. A credencial desce no cordão e balança uma vez (spring), e tudo respeita "reduzir movimento".
- **Tom de voz:** claro e educado, sem gíria. Exemplos: "Garantir ingresso", "Acesso liberado. Sua credencial está pronta.", "Esgotado por enquanto. Avisamos quando abrir o próximo lote."

Os valores ficam em `packages/brand`, usados pelo app. O dashboard repete os mesmos valores no `@theme` do Tailwind (`apps/dashboard/src/app/globals.css`).
