CREATE TYPE "app"."refund_basis" AS ENUM('legal_withdrawal', 'organizer_policy', 'event_canceled', 'payment_issue');--> statement-breakpoint
CREATE TYPE "app"."refund_origin" AS ENUM('buyer', 'event_canceled', 'late_payment', 'duplicate_payment');--> statement-breakpoint
CREATE TYPE "app"."refund_status" AS ENUM('requested', 'approved', 'processing', 'succeeded', 'failed', 'rejected');--> statement-breakpoint
CREATE TABLE "app"."refund_items" (
	"refund_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_cents" bigint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "refund_items_refund_id_order_item_id_pk" PRIMARY KEY("refund_id","order_item_id")
);
--> statement-breakpoint
CREATE TABLE "app"."refunds" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"requested_by" uuid,
	"origin" "app"."refund_origin" NOT NULL,
	"basis" "app"."refund_basis" NOT NULL,
	"status" "app"."refund_status" DEFAULT 'requested' NOT NULL,
	"amount_cents" bigint NOT NULL,
	"reason" text,
	"provider_attempt" integer DEFAULT 1 NOT NULL,
	"provider_refund_id" text,
	"failure_reason" text,
	"rejection_reason" text,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refunds_amount_positive" CHECK ("app"."refunds"."amount_cents" > 0)
);
--> statement-breakpoint
ALTER TABLE "app"."events" ADD COLUMN "refund_deadline_hours" integer;--> statement-breakpoint
ALTER TABLE "app"."events" ADD COLUMN "refund_retention_basis_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."events" ADD COLUMN "refund_fee_refundable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."events" ADD COLUMN "refund_auto_approve" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD COLUMN "paid_payment_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."refund_items" ADD CONSTRAINT "refund_items_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "app"."refunds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refund_items" ADD CONSTRAINT "refund_items_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "app"."order_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refund_items" ADD CONSTRAINT "refund_items_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."refunds" ADD CONSTRAINT "refunds_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "app"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "refund_items_one_active_per_item" ON "app"."refund_items" USING btree ("order_item_id") WHERE "app"."refund_items"."active";--> statement-breakpoint
CREATE INDEX "refunds_order_idx" ON "app"."refunds" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "refunds_organization_status_idx" ON "app"."refunds" USING btree ("organization_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_provider_refund_unique" ON "app"."refunds" USING btree ("provider_refund_id") WHERE "app"."refunds"."provider_refund_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "refunds_payment_issue_unique" ON "app"."refunds" USING btree ("payment_id","origin") WHERE "app"."refunds"."origin" in ('late_payment', 'duplicate_payment');--> statement-breakpoint
ALTER TABLE "app"."events" ADD CONSTRAINT "events_refund_policy_valid" CHECK (("app"."events"."refund_deadline_hours" is null or "app"."events"."refund_deadline_hours" >= 0) and "app"."events"."refund_retention_basis_points" between 0 and 10000);