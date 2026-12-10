CREATE TYPE "app"."fee_discount_kind" AS ENUM('member_month', 'member_overflow', 'member_birthday');--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD COLUMN "fee_discount_kind" "app"."fee_discount_kind";
--> statement-breakpoint
COMMENT ON TYPE app.fee_discount_kind IS 'Origem do desconto do clube na taxa de um ingresso: member_month (dentro do teto mensal do plano), member_overflow (depois do teto, com o desconto reduzido do plano), member_birthday (pedido de aniversário, taxa zero).';
--> statement-breakpoint
COMMENT ON COLUMN app.order_items.fee_discount_kind IS 'Origem do desconto do clube na taxa; nulo = sem desconto. Pedido expirado ou cancelado antes do pagamento devolve o teto mensal pelos itens member_month e o aniversário pelos itens member_birthday.';
