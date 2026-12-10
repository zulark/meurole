-- Planos do clube: leitura pública (página de planos); escrita só por migration ou seed.
GRANT SELECT ON app.membership_plans TO app_api, app_worker;
--> statement-breakpoint
-- Assinaturas: a pessoa lê só as próprias. Quem escreve é o webhook de cobrança, com o papel do worker,
-- porque o estado vem do provedor.
GRANT SELECT ON app.memberships TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.memberships TO app_worker;
--> statement-breakpoint
-- O webhook guarda o cliente do provedor na conta (checkout.session.completed).
GRANT UPDATE (provider_customer_id, updated_at) ON app.users TO app_worker;
--> statement-breakpoint
ALTER TABLE app.membership_plans ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE app.memberships ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY membership_plans_read ON app.membership_plans FOR SELECT TO app_api, app_worker
  USING (true);
--> statement-breakpoint
CREATE POLICY memberships_self_read ON app.memberships FOR SELECT TO app_api
  USING (user_id = app.current_user_id());
--> statement-breakpoint
CREATE POLICY memberships_worker_all ON app.memberships FOR ALL TO app_worker
  USING (true) WITH CHECK (true);
--> statement-breakpoint
-- Assinatura vigente da pessoa logada (ativa ou em nova tentativa de cobrança, dentro do período),
-- com as vantagens do plano e o uso do teto de desconto no mês corrente (fuso de São Paulo).
-- O pedido usa esta função, sem ler a tabela diretamente.
CREATE FUNCTION app.current_membership() RETURNS TABLE (
  membership_id uuid,
  plan_id uuid,
  plan_code text,
  billing_interval app.membership_billing_interval,
  fee_discount_basis_points integer,
  fee_discount_monthly_tickets integer,
  fee_discount_overflow_basis_points integer,
  members_window_ticket_limit integer,
  extended_refund boolean,
  status app.membership_status,
  current_period_end timestamptz,
  fee_discount_tickets_used integer
)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT membership.id, plan.id, plan.code, plan.billing_interval,
           plan.fee_discount_basis_points, plan.fee_discount_monthly_tickets,
           plan.fee_discount_overflow_basis_points, plan.members_window_ticket_limit,
           plan.extended_refund, membership.status, membership.current_period_end,
           coalesce((
             SELECT counter.used FROM app.quota_counters counter
              WHERE counter.scope = 'member_fee_month'
                AND counter.scope_id = membership.id
                AND counter.subject = to_char(now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM')
           ), 0)
      FROM app.memberships membership
      JOIN app.membership_plans plan ON plan.id = membership.plan_id
     WHERE membership.user_id = app.current_user_id()
       AND membership.status IN ('active', 'past_due')
       AND membership.current_period_end > now()
     ORDER BY membership.current_period_end DESC
     LIMIT 1
  $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.current_membership() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_membership() TO app_api, app_worker;
--> statement-breakpoint
DO $$
DECLARE supabase_role text;
BEGIN
  FOREACH supabase_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = supabase_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app FROM %I', supabase_role);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM %I', supabase_role);
    END IF;
  END LOOP;
END
$$;
--> statement-breakpoint
-- A exclusão de conta passa a apagar também o CPF das assinaturas do clube
-- (o cancelamento no provedor acontece antes, na API).
CREATE OR REPLACE FUNCTION app.anonymize_current_user() RETURNS timestamptz
  LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
DECLARE
  target_user_id uuid := app.current_user_id();
  previous_email text;
  deletion_time timestamptz := now();
BEGIN
  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'anonymize_current_user exige app.user_id';
  END IF;

  SELECT email INTO previous_email FROM app.users WHERE id = target_user_id FOR UPDATE;

  UPDATE app.users
     SET email = 'conta-excluida-' || target_user_id || '@meurole.invalid',
         full_name = NULL,
         cpf_encrypted = NULL,
         cpf_hash = NULL,
         cpf_last_digits = NULL,
         phone = NULL,
         birth_date = NULL,
         deleted_at = deletion_time
   WHERE id = target_user_id;

  UPDATE app.order_items
     SET holder_name = NULL, holder_cpf_hash = NULL, holder_cpf_last_digits = NULL
   WHERE user_id = target_user_id;

  UPDATE app.tickets
     SET holder_name = NULL, holder_cpf_last_digits = NULL
   WHERE owner_user_id = target_user_id;

  UPDATE app.memberships SET cpf_hash = NULL WHERE user_id = target_user_id;

  DELETE FROM app.event_favorites WHERE user_id = target_user_id;
  DELETE FROM app.organization_members WHERE user_id = target_user_id;
  DELETE FROM app.organization_invites WHERE lower(email) = lower(previous_email);

  RETURN deletion_time;
END
$$;
