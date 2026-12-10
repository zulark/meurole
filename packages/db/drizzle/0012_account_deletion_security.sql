-- Exclusão de conta a pedido da pessoa (LGPD, art. 18, VI). Apaga os dados pessoais e mantém
-- pedidos, pagamentos e reembolsos, que a lei fiscal e o CDC exigem guardar. Só age sobre o
-- usuário da própria sessão (app.user_id), então o papel da API pode chamar sem risco.
CREATE FUNCTION app.anonymize_current_user() RETURNS timestamptz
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

  DELETE FROM app.organization_members WHERE user_id = target_user_id;
  DELETE FROM app.organization_invites WHERE lower(email) = lower(previous_email);

  RETURN deletion_time;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.anonymize_current_user() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.anonymize_current_user() TO app_api;
