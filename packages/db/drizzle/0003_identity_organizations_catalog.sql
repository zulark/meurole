CREATE TYPE "app"."access_list_identifier_kind" AS ENUM('cpf', 'email');--> statement-breakpoint
CREATE TYPE "app"."event_status" AS ENUM('draft', 'published', 'canceled');--> statement-breakpoint
CREATE TYPE "app"."queue_mode" AS ENUM('off', 'always');--> statement-breakpoint
CREATE TYPE "app"."sales_window_kind" AS ENUM('public', 'code', 'list');--> statement-breakpoint
CREATE TYPE "app"."session_status" AS ENUM('scheduled', 'canceled');--> statement-breakpoint
CREATE TYPE "app"."ticket_type_status" AS ENUM('active', 'hidden');--> statement-breakpoint
CREATE TYPE "app"."organization_role" AS ENUM('owner', 'admin', 'finance', 'operator');--> statement-breakpoint
CREATE TYPE "app"."organization_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TABLE "app"."access_codes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"sales_window_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"max_uses" integer NOT NULL,
	"used_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_codes_usage_within_limit" CHECK ("app"."access_codes"."used_count" >= 0 and "app"."access_codes"."used_count" <= "app"."access_codes"."max_uses")
);
--> statement-breakpoint
CREATE TABLE "app"."access_list_entries" (
	"sales_window_id" uuid NOT NULL,
	"identifier_hash" text NOT NULL,
	"identifier_kind" "app"."access_list_identifier_kind" NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_list_entries_sales_window_id_identifier_hash_pk" PRIMARY KEY("sales_window_id","identifier_hash")
);
--> statement-breakpoint
CREATE TABLE "app"."event_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"doors_open_at" timestamp with time zone,
	"status" "app"."session_status" DEFAULT 'scheduled' NOT NULL,
	"queue_mode" "app"."queue_mode" DEFAULT 'off' NOT NULL,
	"queue_admit_per_minute" integer DEFAULT 600 NOT NULL,
	"half_price_quota" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_sessions_admit_rate_positive" CHECK ("app"."event_sessions"."queue_admit_per_minute" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"category" text,
	"cover_image_url" text,
	"venue_name" text NOT NULL,
	"venue_address" text,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"timezone" text DEFAULT 'America/Sao_Paulo' NOT NULL,
	"minimum_age" integer,
	"status" "app"."event_status" DEFAULT 'draft' NOT NULL,
	"requires_nominal_tickets" boolean DEFAULT false NOT NULL,
	"max_tickets_per_cpf" integer,
	"service_fee_basis_points" integer DEFAULT 0 NOT NULL,
	"service_fee_fixed_cents" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"canceled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_service_fee_non_negative" CHECK ("app"."events"."service_fee_basis_points" >= 0 and "app"."events"."service_fee_fixed_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "app"."lots" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"ticket_type_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"name" text NOT NULL,
	"price_cents" bigint NOT NULL,
	"half_price_cents" bigint,
	"quantity" integer NOT NULL,
	"held" integer DEFAULT 0 NOT NULL,
	"sold" integer DEFAULT 0 NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lots_stock_within_quantity" CHECK ("app"."lots"."held" >= 0 and "app"."lots"."sold" >= 0 and "app"."lots"."held" + "app"."lots"."sold" <= "app"."lots"."quantity"),
	CONSTRAINT "lots_prices_non_negative" CHECK ("app"."lots"."price_cents" >= 0 and ("app"."lots"."half_price_cents" is null or "app"."lots"."half_price_cents" >= 0))
);
--> statement-breakpoint
CREATE TABLE "app"."sales_window_ticket_types" (
	"sales_window_id" uuid NOT NULL,
	"ticket_type_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	CONSTRAINT "sales_window_ticket_types_sales_window_id_ticket_type_id_pk" PRIMARY KEY("sales_window_id","ticket_type_id")
);
--> statement-breakpoint
CREATE TABLE "app"."sales_windows" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"kind" "app"."sales_window_kind" NOT NULL,
	"name" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"max_tickets_per_user" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_windows_period_valid" CHECK ("app"."sales_windows"."ends_at" > "app"."sales_windows"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "app"."ticket_types" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"max_per_order" integer DEFAULT 6 NOT NULL,
	"half_price_enabled" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" "app"."ticket_type_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_types_max_per_order_positive" CHECK ("app"."ticket_types"."max_per_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"cpf_encrypted" text,
	"cpf_hash" text,
	"cpf_last_digits" text,
	"phone" text,
	"birth_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."organization_invites" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role" "app"."organization_role" NOT NULL,
	"token_hash" text NOT NULL,
	"invited_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."organization_members" (
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "app"."organization_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "app"."organizations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"document" text,
	"status" "app"."organization_status" DEFAULT 'active' NOT NULL,
	"stripe_account_id" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."access_codes" ADD CONSTRAINT "access_codes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."access_codes" ADD CONSTRAINT "access_codes_sales_window_id_sales_windows_id_fk" FOREIGN KEY ("sales_window_id") REFERENCES "app"."sales_windows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."access_list_entries" ADD CONSTRAINT "access_list_entries_sales_window_id_sales_windows_id_fk" FOREIGN KEY ("sales_window_id") REFERENCES "app"."sales_windows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."access_list_entries" ADD CONSTRAINT "access_list_entries_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_sessions" ADD CONSTRAINT "event_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."event_sessions" ADD CONSTRAINT "event_sessions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."events" ADD CONSTRAINT "events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lots" ADD CONSTRAINT "lots_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lots" ADD CONSTRAINT "lots_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lots" ADD CONSTRAINT "lots_session_id_event_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "app"."event_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lots" ADD CONSTRAINT "lots_ticket_type_id_ticket_types_id_fk" FOREIGN KEY ("ticket_type_id") REFERENCES "app"."ticket_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_window_ticket_types" ADD CONSTRAINT "sales_window_ticket_types_sales_window_id_sales_windows_id_fk" FOREIGN KEY ("sales_window_id") REFERENCES "app"."sales_windows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_window_ticket_types" ADD CONSTRAINT "sales_window_ticket_types_ticket_type_id_ticket_types_id_fk" FOREIGN KEY ("ticket_type_id") REFERENCES "app"."ticket_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_window_ticket_types" ADD CONSTRAINT "sales_window_ticket_types_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_window_ticket_types" ADD CONSTRAINT "sales_window_ticket_types_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_windows" ADD CONSTRAINT "sales_windows_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_windows" ADD CONSTRAINT "sales_windows_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."sales_windows" ADD CONSTRAINT "sales_windows_session_id_event_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "app"."event_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."ticket_types" ADD CONSTRAINT "ticket_types_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."ticket_types" ADD CONSTRAINT "ticket_types_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "app"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."ticket_types" ADD CONSTRAINT "ticket_types_session_id_event_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "app"."event_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."users" ADD CONSTRAINT "users_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organization_invites" ADD CONSTRAINT "organization_invites_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organization_invites" ADD CONSTRAINT "organization_invites_invited_by_users_id_fk" FOREIGN KEY ("invited_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "app"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."organizations" ADD CONSTRAINT "organizations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "access_codes_window_code_unique" ON "app"."access_codes" USING btree ("sales_window_id","code_hash");--> statement-breakpoint
CREATE INDEX "event_sessions_event_starts_idx" ON "app"."event_sessions" USING btree ("event_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "events_organization_slug_unique" ON "app"."events" USING btree ("organization_id","slug");--> statement-breakpoint
CREATE INDEX "events_status_city_idx" ON "app"."events" USING btree ("status","city");--> statement-breakpoint
CREATE UNIQUE INDEX "lots_ticket_type_sequence_unique" ON "app"."lots" USING btree ("ticket_type_id","sequence");--> statement-breakpoint
CREATE INDEX "lots_session_idx" ON "app"."lots" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "sales_windows_session_idx" ON "app"."sales_windows" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "ticket_types_session_idx" ON "app"."ticket_types" USING btree ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_cpf_hash_unique" ON "app"."users" USING btree ("cpf_hash") WHERE "app"."users"."cpf_hash" is not null;--> statement-breakpoint
CREATE INDEX "users_email_idx" ON "app"."users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_invites_token_hash_unique" ON "app"."organization_invites" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "organization_invites_email_idx" ON "app"."organization_invites" USING btree ("email");--> statement-breakpoint
CREATE INDEX "organization_invites_organization_idx" ON "app"."organization_invites" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "organization_members_user_idx" ON "app"."organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_unique" ON "app"."organizations" USING btree ("slug");