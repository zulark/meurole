-- Descrições em português de tabelas, colunas e tipos.
COMMENT ON SCHEMA app_meta IS 'Controle das migrations aplicadas (Drizzle).';
--> statement-breakpoint
COMMENT ON TABLE app.access_codes IS 'Códigos de pré-venda, guardados só como hash.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.sales_window_id IS 'Janela de pré-venda.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.code_hash IS 'Hash do código.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.max_uses IS 'Quantas vezes o código pode ser usado.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.used_count IS 'Quantas vezes já foi usado.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_codes.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.access_list_entries IS 'Lista de pré-venda (CPFs ou e-mails autorizados), guardada só como hash.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_list_entries.sales_window_id IS 'Janela de pré-venda.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_list_entries.identifier_hash IS 'Hash do CPF ou e-mail autorizado.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_list_entries.identifier_kind IS 'Tipo do identificador: CPF ou e-mail.';
--> statement-breakpoint
COMMENT ON COLUMN app.access_list_entries.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.access_list_entries.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.event_sessions IS 'Sessões (datas) de um evento. Estoque, fila virtual e cota de meia são por sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.starts_at IS 'Início da sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.ends_at IS 'Fim da sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.doors_open_at IS 'Abertura dos portões.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.status IS 'Situação: agendada ou cancelada.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.queue_mode IS 'Fila virtual: desligada ou sempre ligada.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.queue_admit_per_minute IS 'Quantas pessoas a fila libera por minuto para comprar.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.half_price_quota IS 'Cota de meia-entrada da sessão (padrão legal: 40% da carga).';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.event_sessions.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.events IS 'Eventos (show, festa, peça, congresso). Têm sessões, tipos de ingresso e lotes.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.title IS 'Título do evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.slug IS 'Título em formato de URL.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.description IS 'Descrição exibida na página do evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.category IS 'Categoria livre (show, teatro, festa…).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.cover_image_url IS 'Imagem de capa.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.venue_name IS 'Nome do local.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.venue_address IS 'Endereço do local.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.city IS 'Cidade.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.state IS 'UF.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.timezone IS 'Fuso horário do evento (ex.: America/Sao_Paulo); datas são exibidas nele.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.minimum_age IS 'Idade mínima (classificação etária).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.status IS 'Situação: rascunho, publicado ou cancelado.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.requires_nominal_tickets IS 'Ingressos nominais: cada ingresso exige nome e CPF do titular.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.max_tickets_per_cpf IS 'Limite de ingressos por CPF no evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.service_fee_basis_points IS 'Taxa de serviço percentual, em pontos-base (1000 = 10%).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.service_fee_fixed_cents IS 'Taxa de serviço fixa por ingresso, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.refund_deadline_hours IS 'Política da empresa: reembolso até N horas antes da sessão (nulo = só o arrependimento legal).';
--> statement-breakpoint
COMMENT ON COLUMN app.events.refund_retention_basis_points IS 'Política da empresa: parte retida no reembolso, em pontos-base.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.refund_fee_refundable IS 'Política da empresa: a taxa de serviço volta no reembolso?';
--> statement-breakpoint
COMMENT ON COLUMN app.events.refund_auto_approve IS 'Política da empresa: reembolso aprovado sem análise manual?';
--> statement-breakpoint
COMMENT ON COLUMN app.events.published_at IS 'Quando foi publicado.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.canceled_at IS 'Quando foi cancelado.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.events.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.lots IS 'Lotes de um tipo de ingresso (1º lote, 2º lote…), cada um com preço e estoque próprios. held + sold nunca passa de quantity.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.session_id IS 'Sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.ticket_type_id IS 'Tipo de ingresso.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.sequence IS 'Ordem do lote (1, 2, 3…); o próximo abre quando o anterior esgota ou vence.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.name IS 'Nome do lote (ex.: 1º lote).';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.price_cents IS 'Preço da inteira, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.half_price_cents IS 'Preço da meia, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.quantity IS 'Quantidade total à venda.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.held IS 'Reservados em pedidos aguardando pagamento.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.sold IS 'Vendidos (pagos).';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.starts_at IS 'Início das vendas do lote.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.ends_at IS 'Fim das vendas do lote.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.lots.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.sales_window_ticket_types IS 'Quais tipos de ingresso cada janela de venda libera.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_window_ticket_types.sales_window_id IS 'Janela de venda.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_window_ticket_types.ticket_type_id IS 'Tipo de ingresso liberado.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_window_ticket_types.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_window_ticket_types.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON TABLE app.sales_windows IS 'Janelas de venda de uma sessão: venda geral, pré-venda por código ou por lista.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.session_id IS 'Sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.kind IS 'Tipo: pública, por código ou por lista.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.name IS 'Nome da janela (ex.: Pré-venda fã-clube).';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.starts_at IS 'Abertura.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.ends_at IS 'Fechamento.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.max_tickets_per_user IS 'Limite de ingressos por usuário nesta janela.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.sales_windows.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.ticket_types IS 'Tipos de ingresso de uma sessão (pista, camarote, VIP…). O preço fica nos lotes.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.session_id IS 'Sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.name IS 'Nome do tipo (ex.: Pista).';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.description IS 'Descrição do que o ingresso dá direito.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.max_per_order IS 'Máximo deste tipo por pedido.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.half_price_enabled IS 'Aceita meia-entrada.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.sort_order IS 'Ordem de exibição.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.status IS 'Situação: ativo ou oculto.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.ticket_types.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.user_consents IS 'Prova de aceite e consentimento (LGPD, art. 8º). Só recebe inserções; o estado vigente é a linha mais recente de cada finalidade.';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.user_id IS 'Usuário que decidiu.';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.purpose IS 'Finalidade: termos de uso, política de privacidade ou marketing.';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.version IS 'Versão do documento aceito (data, ex.: 2026-12-09).';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.granted IS 'Verdadeiro = aceitou/consentiu; falso = recusou ou retirou.';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.source IS 'Onde a decisão foi tomada: painel ou app.';
--> statement-breakpoint
COMMENT ON COLUMN app.user_consents.created_at IS 'Quando a decisão foi registrada.';
--> statement-breakpoint
COMMENT ON TABLE app.users IS 'Usuários (compradores e equipe das empresas). Espelha auth.users do Supabase, com os dados de perfil.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.id IS 'Mesmo id do usuário no Supabase Auth (auth.users).';
--> statement-breakpoint
COMMENT ON COLUMN app.users.email IS 'E-mail da conta, em minúsculas.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.full_name IS 'Nome completo.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.cpf_encrypted IS 'CPF criptografado (AES-256-GCM). Nunca sai da API em texto puro, só mascarado.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.cpf_hash IS 'HMAC do CPF, para busca e unicidade sem revelar o número.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.cpf_last_digits IS 'Últimos dígitos do CPF, para exibir mascarado.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.phone IS 'Celular no formato +55DDDNÚMERO.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.birth_date IS 'Data de nascimento, usada na classificação etária.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.deleted_at IS 'Conta excluída a pedido da pessoa (LGPD): dados pessoais apagados nesta data.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.users.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.organization_invites IS 'Convites para entrar na equipe de uma empresa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.organization_id IS 'Empresa que convida.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.email IS 'E-mail convidado; o aceite exige entrar com este e-mail.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.role IS 'Papel que a pessoa terá ao aceitar.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.token_hash IS 'Hash do token do convite (o token aparece só na criação).';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.invited_by IS 'Quem enviou o convite.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.expires_at IS 'Validade do convite.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.accepted_at IS 'Quando foi aceito.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_invites.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.organization_members IS 'Equipe de cada empresa e o papel de cada pessoa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_members.organization_id IS 'Empresa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_members.user_id IS 'Membro.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_members.role IS 'Papel: proprietário, administrador, financeiro ou operador.';
--> statement-breakpoint
COMMENT ON COLUMN app.organization_members.created_at IS 'Quando entrou na equipe.';
--> statement-breakpoint
COMMENT ON TABLE app.organizations IS 'Empresas organizadoras (produtoras, casas de show). Todo evento pertence a uma.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.name IS 'Nome da empresa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.slug IS 'Nome em formato de URL, único.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.document IS 'CNPJ sem pontuação (aceita o formato alfanumérico).';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.status IS 'Situação: ativa ou suspensa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.stripe_account_id IS 'Conta conectada no Stripe (repasses, pós-MVP).';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.created_by IS 'Usuário que criou a empresa.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.organizations.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.audit_log IS 'Log de auditoria de ações administrativas (alterar preço, reembolsar, mudar papel).';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.organization_id IS 'Empresa afetada.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.actor_user_id IS 'Quem fez a ação.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.action IS 'Ação realizada.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.entity IS 'Tipo da entidade afetada.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.entity_id IS 'Id da entidade afetada.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.diff IS 'O que mudou (antes e depois).';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.ip IS 'IP de origem.';
--> statement-breakpoint
COMMENT ON COLUMN app.audit_log.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.idempotency_keys IS 'Chaves de idempotência (header Idempotency-Key): repetir a mesma requisição devolve a mesma resposta.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.user_id IS 'Usuário que fez a requisição.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.key IS 'Valor do header Idempotency-Key.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.route IS 'Rota chamada.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.request_hash IS 'Hash do corpo; mesma chave com corpo diferente é recusada.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.status IS 'Situação: em andamento ou concluída.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.response_code IS 'Status HTTP guardado.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.response_body IS 'Resposta guardada.';
--> statement-breakpoint
COMMENT ON COLUMN app.idempotency_keys.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.outbox_events IS 'Outbox: eventos de domínio gravados na mesma transação da mudança e publicados depois pelo worker.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.id IS 'Sequência de publicação.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.aggregate IS 'Tipo da entidade (ex.: order).';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.aggregate_id IS 'Id da entidade.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.type IS 'Tipo do evento (ex.: OrderPaid).';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.payload IS 'Dados do evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.attempts IS 'Tentativas de publicação.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.published_at IS 'Quando foi publicado.';
--> statement-breakpoint
COMMENT ON COLUMN app.outbox_events.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.order_items IS 'Itens do pedido: um por ingresso, com preço congelado como num recibo.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.order_id IS 'Pedido.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.user_id IS 'Comprador.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.ticket_type_id IS 'Tipo de ingresso.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.lot_id IS 'Lote de onde saiu o preço e o estoque.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.ticket_type_name IS 'Nome do tipo no momento da compra.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.lot_name IS 'Nome do lote no momento da compra.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.price_variant IS 'Inteira ou meia.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.unit_price_cents IS 'Preço do ingresso, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.fee_cents IS 'Taxa de serviço deste ingresso, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.holder_name IS 'Nome do titular (ingresso nominal).';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.holder_cpf_hash IS 'HMAC do CPF do titular.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.holder_cpf_last_digits IS 'Últimos dígitos do CPF do titular.';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON TABLE app.orders IS 'Pedidos de compra. No MVP o pedido é a própria reserva: nasce aguardando pagamento, segura o estoque e expira sozinho.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.user_id IS 'Comprador.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.session_id IS 'Sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.sales_window_id IS 'Janela de venda usada.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.access_code_id IS 'Código de pré-venda usado, se houver.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.buyer_cpf_hash IS 'HMAC do CPF do comprador no momento da compra (limite por CPF).';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.status IS 'Situação: aguardando pagamento, pago, emitido, expirado, cancelado, pago com atraso, reembolsado ou parcialmente reembolsado.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.subtotal_cents IS 'Soma dos ingressos, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.fees_cents IS 'Taxas de serviço, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.total_cents IS 'Total cobrado, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.currency IS 'Moeda (BRL).';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.expires_at IS 'Prazo para pagar; depois disso o estoque volta.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.paid_at IS 'Quando o pagamento foi confirmado.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.paid_payment_id IS 'Pagamento que quitou o pedido; um segundo pagamento aprovado é devolvido.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.fulfilled_at IS 'Quando os ingressos foram emitidos.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.closed_at IS 'Quando expirou ou foi cancelado.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.orders.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.payment_events IS 'Webhooks recebidos do provedor de pagamento; o id do evento deduplica entregas repetidas.';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.id IS 'Id do evento no provedor.';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.provider IS 'Provedor (stripe).';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.type IS 'Tipo do evento (ex.: payment_intent.succeeded).';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.payload IS 'Conteúdo recebido.';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.received_at IS 'Quando chegou.';
--> statement-breakpoint
COMMENT ON COLUMN app.payment_events.processed_at IS 'Quando foi processado.';
--> statement-breakpoint
COMMENT ON TABLE app.payments IS 'Pagamentos no provedor (Stripe). Um pedido tem no máximo um pagamento em andamento.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.order_id IS 'Pedido.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.user_id IS 'Pagador.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.provider IS 'Provedor de pagamento (stripe).';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.provider_payment_id IS 'Id do pagamento no provedor (PaymentIntent).';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.method IS 'Forma: Pix ou cartão.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.amount_cents IS 'Valor, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.status IS 'Situação: pendente, exige ação, aprovado, recusado ou cancelado.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.failure_reason IS 'Motivo da recusa, quando houver.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.payments.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.quota_counters IS 'Contadores de limite: por CPF no evento, por usuário na janela e cota de meia da sessão. Só mudam por funções do banco.';
--> statement-breakpoint
COMMENT ON COLUMN app.quota_counters.scope IS 'Tipo do limite: event_cpf, window_user ou session_half.';
--> statement-breakpoint
COMMENT ON COLUMN app.quota_counters.scope_id IS 'Evento, janela ou sessão a que o limite se refere.';
--> statement-breakpoint
COMMENT ON COLUMN app.quota_counters.subject IS 'Quem consome o limite (hash do CPF, usuário ou a própria sessão).';
--> statement-breakpoint
COMMENT ON COLUMN app.quota_counters.used IS 'Quanto já foi usado.';
--> statement-breakpoint
COMMENT ON COLUMN app.quota_counters.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.refund_items IS 'Ingressos incluídos em cada reembolso; um ingresso nunca é reembolsado duas vezes.';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.refund_id IS 'Reembolso.';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.order_item_id IS 'Item (ingresso) reembolsado.';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.user_id IS 'Comprador.';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.amount_cents IS 'Valor devolvido por este ingresso, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.refund_items.active IS 'Falso quando o reembolso foi rejeitado: o ingresso pode ser pedido de novo.';
--> statement-breakpoint
COMMENT ON TABLE app.refunds IS 'Reembolsos: pedido do comprador, automáticos (pagamento atrasado ou duplicado, evento cancelado) e a execução no provedor.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.order_id IS 'Pedido reembolsado.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.payment_id IS 'Pagamento devolvido.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.user_id IS 'Comprador.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.requested_by IS 'Quem pediu (nulo quando automático).';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.origin IS 'Origem: comprador, evento cancelado, pagamento atrasado ou duplicado.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.basis IS 'Fundamento: arrependimento legal, política da empresa, evento cancelado ou problema no pagamento.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.status IS 'Situação: pedido, aprovado, processando, concluído, falhou ou rejeitado.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.amount_cents IS 'Valor devolvido, em centavos.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.reason IS 'Motivo informado pelo comprador.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.provider_attempt IS 'Número da tentativa no provedor; entra na chave de idempotência.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.provider_refund_id IS 'Id do reembolso no provedor.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.failure_reason IS 'Motivo da falha no provedor.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.rejection_reason IS 'Motivo da rejeição pela empresa.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.decided_by IS 'Quem aprovou ou rejeitou.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.decided_at IS 'Quando foi decidido.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.processed_at IS 'Quando o provedor concluiu.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.created_at IS 'Quando o registro foi criado.';
--> statement-breakpoint
COMMENT ON COLUMN app.refunds.updated_at IS 'Última alteração.';
--> statement-breakpoint
COMMENT ON TABLE app.tickets IS 'Ingressos emitidos. O QR Code é derivado do segredo e muda a cada 30 segundos.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.id IS 'Identificador (UUID v7, ordenável no tempo).';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.organization_id IS 'Empresa dona do registro; base do isolamento por empresa (RLS).';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.order_id IS 'Pedido.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.order_item_id IS 'Item do pedido (1 item → 1 ingresso, emissão idempotente).';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.event_id IS 'Evento.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.session_id IS 'Sessão.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.ticket_type_id IS 'Tipo de ingresso.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.owner_user_id IS 'Dono do ingresso.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.holder_name IS 'Nome do titular (ingresso nominal).';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.holder_cpf_last_digits IS 'Últimos dígitos do CPF do titular.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.price_variant IS 'Inteira ou meia.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.status IS 'Situação: válido, usado ou cancelado.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.secret_encrypted IS 'Segredo do QR Code, criptografado.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.issued_at IS 'Quando foi emitido.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.used_at IS 'Quando foi validado na entrada.';
--> statement-breakpoint
COMMENT ON COLUMN app.tickets.canceled_at IS 'Quando foi cancelado (reembolso ou evento cancelado).';
--> statement-breakpoint
COMMENT ON TYPE app.access_list_identifier_kind IS 'Identificador da lista de pré-venda: cpf, email.';
--> statement-breakpoint
COMMENT ON TYPE app.event_status IS 'Evento: draft (rascunho), published (publicado), canceled (cancelado).';
--> statement-breakpoint
COMMENT ON TYPE app.queue_mode IS 'Fila virtual: off (desligada), always (sempre ligada).';
--> statement-breakpoint
COMMENT ON TYPE app.sales_window_kind IS 'Janela de venda: public (geral), code (por código), list (por lista).';
--> statement-breakpoint
COMMENT ON TYPE app.session_status IS 'Sessão: scheduled (agendada), canceled (cancelada).';
--> statement-breakpoint
COMMENT ON TYPE app.ticket_type_status IS 'Tipo de ingresso: active (ativo), hidden (oculto).';
--> statement-breakpoint
COMMENT ON TYPE app.consent_purpose IS 'Finalidade: terms_of_use (termos de uso), privacy_policy (política de privacidade), marketing.';
--> statement-breakpoint
COMMENT ON TYPE app.consent_source IS 'Origem da decisão: dashboard (painel), mobile (app).';
--> statement-breakpoint
COMMENT ON TYPE app.organization_role IS 'Papel: owner (proprietário), admin (administrador), finance (financeiro), operator (operador).';
--> statement-breakpoint
COMMENT ON TYPE app.organization_status IS 'Empresa: active (ativa), suspended (suspensa).';
--> statement-breakpoint
COMMENT ON TYPE app.order_status IS 'Pedido: awaiting_payment (aguardando pagamento), paid (pago), fulfilled (ingressos emitidos), expired (expirado), canceled (cancelado), late_paid (pago depois de expirar), refunded (reembolsado), partially_refunded (parcialmente reembolsado).';
--> statement-breakpoint
COMMENT ON TYPE app.payment_method IS 'Forma de pagamento: pix, card (cartão).';
--> statement-breakpoint
COMMENT ON TYPE app.payment_status IS 'Pagamento: pending (pendente), requires_action (exige ação), succeeded (aprovado), failed (recusado), canceled (cancelado).';
--> statement-breakpoint
COMMENT ON TYPE app.price_variant IS 'Preço: full (inteira), half (meia).';
--> statement-breakpoint
COMMENT ON TYPE app.refund_basis IS 'Fundamento do reembolso: legal_withdrawal (arrependimento legal), organizer_policy (política da empresa), event_canceled (evento cancelado), payment_issue (problema no pagamento).';
--> statement-breakpoint
COMMENT ON TYPE app.refund_origin IS 'Origem do reembolso: buyer (comprador), event_canceled (evento cancelado), late_payment (pagamento atrasado), duplicate_payment (pagamento duplicado).';
--> statement-breakpoint
COMMENT ON TYPE app.refund_status IS 'Reembolso: requested (pedido), approved (aprovado), processing (processando), succeeded (concluído), failed (falhou), rejected (rejeitado).';
--> statement-breakpoint
COMMENT ON TYPE app.ticket_status IS 'Ingresso: valid (válido), used (usado), canceled (cancelado).';
