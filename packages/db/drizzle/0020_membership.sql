CREATE TYPE "app"."membership_billing_interval" AS ENUM('month', 'year');--> statement-breakpoint
CREATE TYPE "app"."membership_status" AS ENUM('incomplete', 'active', 'past_due', 'canceled', 'expired');--> statement-breakpoint
ALTER TYPE "app"."sales_window_kind" ADD VALUE 'members';--> statement-breakpoint
CREATE TABLE "app"."membership_plans" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"billing_interval" "app"."membership_billing_interval" NOT NULL,
	"price_cents" bigint NOT NULL,
	"provider_price_id" text NOT NULL,
	"fee_discount_basis_points" integer NOT NULL,
	"fee_discount_monthly_tickets" integer NOT NULL,
	"fee_discount_overflow_basis_points" integer DEFAULT 0 NOT NULL,
	"members_window_ticket_limit" integer NOT NULL,
	"extended_refund" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "membership_plans_values_valid" CHECK ("app"."membership_plans"."price_cents" >= 0 and "app"."membership_plans"."fee_discount_basis_points" between 0 and 10000 and "app"."membership_plans"."fee_discount_overflow_basis_points" between 0 and 10000 and "app"."membership_plans"."fee_discount_monthly_tickets" >= 0 and "app"."membership_plans"."members_window_ticket_limit" >= 0)
);
--> statement-breakpoint
CREATE TABLE "app"."memberships" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"cpf_hash" text,
	"status" "app"."membership_status" DEFAULT 'incomplete' NOT NULL,
	"provider" text NOT NULL,
	"provider_customer_id" text NOT NULL,
	"provider_subscription_id" text NOT NULL,
	"current_period_start" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"withdrawal_deadline" timestamp with time zone,
	"started_at" timestamp with time zone,
	"canceled_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."event_sessions" ADD COLUMN "queue_member_share_basis_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."events" ADD COLUMN "member_refund_deadline_hours" integer;--> statement-breakpoint
ALTER TABLE "app"."users" ADD COLUMN "provider_customer_id" text;--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD COLUMN "fee_discount_cents" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD COLUMN "membership_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."memberships" ADD CONSTRAINT "memberships_plan_id_membership_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "app"."membership_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "membership_plans_code_interval_unique" ON "app"."membership_plans" USING btree ("code","billing_interval");--> statement-breakpoint
CREATE UNIQUE INDEX "membership_plans_provider_price_unique" ON "app"."membership_plans" USING btree ("provider_price_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_provider_subscription_unique" ON "app"."memberships" USING btree ("provider","provider_subscription_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_one_current_per_cpf" ON "app"."memberships" USING btree ("cpf_hash") WHERE "app"."memberships"."status" in ('incomplete', 'active', 'past_due');--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_one_current_per_user" ON "app"."memberships" USING btree ("user_id") WHERE "app"."memberships"."status" in ('incomplete', 'active', 'past_due');--> statement-breakpoint
CREATE INDEX "memberships_period_end_idx" ON "app"."memberships" USING btree ("current_period_end");--> statement-breakpoint
ALTER TABLE "app"."orders" ADD CONSTRAINT "orders_membership_id_memberships_id_fk" FOREIGN KEY ("membership_id") REFERENCES "app"."memberships"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_sessions" ADD CONSTRAINT "event_sessions_member_share_valid" CHECK ("app"."event_sessions"."queue_member_share_basis_points" between 0 and 5000);--> statement-breakpoint
ALTER TABLE "app"."events" ADD CONSTRAINT "events_member_refund_deadline_non_negative" CHECK ("app"."events"."member_refund_deadline_hours" is null or "app"."events"."member_refund_deadline_hours" >= 0);--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD CONSTRAINT "order_items_fee_discount_non_negative" CHECK ("app"."order_items"."fee_discount_cents" >= 0);
--> statement-breakpoint
COMMENT ON TYPE app.membership_billing_interval IS 'Periodicidade da cobrança do plano do clube: month (mensal), year (anual, à vista).';
--> statement-breakpoint
COMMENT ON TYPE app.membership_status IS 'Situação da assinatura do clube, espelho normalizado do provedor: incomplete (primeira cobrança pendente), active (em dia), past_due (cobrança recusada, em nova tentativa; vantagens mantidas), canceled (cancelada), expired (período terminou sem renovação).';
--> statement-breakpoint
COMMENT ON TYPE app.sales_window_kind IS 'Janela de venda: public (geral), code (por código), list (por lista), members (membros do clube, com assinatura vigente).';
--> statement-breakpoint
COMMENT ON TABLE app.membership_plans IS 'Planos do Clube Rolezeiro (catálogo global, sem empresa). Mensal e anual do mesmo nível são linhas separadas; escrita só por migration ou seed.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.id IS 'Identificador do plano.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.code IS 'Nível do plano: rolezeiro ou rolezeiro_mais.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.name IS 'Nome exibido do plano.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.billing_interval IS 'Periodicidade da cobrança.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.price_cents IS 'Preço por período em centavos; espelho do preço no provedor, só para exibir.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.provider_price_id IS 'Preço recorrente no provedor de cobrança (price_… do Stripe).';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.fee_discount_basis_points IS 'Desconto na taxa de serviço até o teto mensal, em pontos-base (5000 = 50%).';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.fee_discount_monthly_tickets IS 'Quantos ingressos por mês recebem o desconto na taxa.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.fee_discount_overflow_basis_points IS 'Desconto na taxa depois do teto mensal, em pontos-base (0 = sem desconto).';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.members_window_ticket_limit IS 'Máximo de ingressos por evento na pré-venda de membros.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.extended_refund IS 'Se dá direito ao prazo de reembolso estendido dos eventos que aderirem.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.active IS 'Plano à venda para novas assinaturas.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.created_at IS 'Quando o plano foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.membership_plans.updated_at IS 'Última alteração do plano.';
--> statement-breakpoint
COMMENT ON TABLE app.memberships IS 'Assinaturas do Clube Rolezeiro, uma linha por assinatura no provedor. Só o webhook de cobrança (papel do worker) escreve; a pessoa lê as próprias.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.id IS 'Identificador da assinatura.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.user_id IS 'Conta assinante.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.plan_id IS 'Plano atual; muda quando a pessoa troca de nível ou periodicidade.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.cpf_hash IS 'Hash do CPF da conta na assinatura: garante uma assinatura vigente por CPF. Apagado na exclusão de conta.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.status IS 'Situação da assinatura, normalizada a partir do provedor.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.provider IS 'Provedor de cobrança (stripe).';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.provider_customer_id IS 'Cliente no provedor (cus_…).';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.provider_subscription_id IS 'Assinatura no provedor (sub_…).';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.current_period_start IS 'Início do período pago atual.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.current_period_end IS 'Fim do período pago atual; depois dele, sem renovação, a assinatura expira.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.cancel_at_period_end IS 'Cancelada pela pessoa: continua até o fim do período e não renova.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.withdrawal_deadline IS 'Fim do prazo de arrependimento (7 dias da primeira assinatura), com devolução integral.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.started_at IS 'Quando a assinatura começou.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.canceled_at IS 'Quando o cancelamento foi pedido.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.ended_at IS 'Quando a assinatura terminou de fato.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.created_at IS 'Quando a linha foi criada.';
--> statement-breakpoint
COMMENT ON COLUMN app.memberships.updated_at IS 'Última alteração da linha.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.queue_member_share_basis_points IS 'Fração de cada lote de admissão da fila reservada à faixa de membros do clube, em pontos-base (0 a 5000; 0 = sem faixa).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.member_refund_deadline_hours IS 'Prazo de reembolso para membros Rolezeiro Mais, em horas antes da sessão; nulo = política normal.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.provider_customer_id IS 'Cliente no provedor de cobrança (cus_…), reaproveitado entre assinaturas do clube.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.membership_id IS 'Assinatura do clube usada no pedido (pré-venda de membros ou desconto na taxa).';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.fee_discount_cents IS 'Desconto do clube na taxa deste ingresso, em centavos; fee_cents já é o valor cobrado depois dele.';
