GRANT SELECT, INSERT ON app.refunds, app.refund_items TO app_api;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.refunds, app.refund_items TO app_worker;
--> statement-breakpoint
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['refunds', 'refund_items'] LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('CREATE POLICY %I ON app.%I FOR ALL TO app_worker USING (true) WITH CHECK (true)', table_name || '_worker_all', table_name);
    EXECUTE format('CREATE POLICY %I ON app.%I FOR SELECT TO app_api USING (user_id = app.current_user_id())', table_name || '_buyer_read', table_name);
    EXECUTE format('CREATE POLICY %I ON app.%I FOR SELECT TO app_api USING (organization_id = app.current_organization_id())', table_name || '_tenant_read', table_name);
  END LOOP;
END
$$;
--> statement-breakpoint
-- O comprador só abre pedido de reembolso para si, e ele nasce aguardando decisão.
-- Aprovar, rejeitar e executar no provedor roda com o papel do sistema.
CREATE POLICY refunds_buyer_request ON app.refunds FOR INSERT TO app_api
  WITH CHECK (
    user_id = app.current_user_id()
    AND requested_by = app.current_user_id()
    AND origin = 'buyer'
    AND status = 'requested'
  );
--> statement-breakpoint
CREATE POLICY refund_items_buyer_request ON app.refund_items FOR INSERT TO app_api
  WITH CHECK (user_id = app.current_user_id() AND active);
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
-- Pedidos pagos antes desta coluna existir apontam para o primeiro pagamento aprovado.
UPDATE app.orders AS paid_order
SET paid_payment_id = (
  SELECT payment.id FROM app.payments AS payment
  WHERE payment.order_id = paid_order.id AND payment.status = 'succeeded'
  ORDER BY payment.created_at
  LIMIT 1
)
WHERE paid_order.paid_payment_id IS NULL AND paid_order.paid_at IS NOT NULL;
