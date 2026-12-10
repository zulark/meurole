CREATE TYPE "app"."consent_purpose" AS ENUM('terms_of_use', 'privacy_policy', 'marketing');--> statement-breakpoint
CREATE TYPE "app"."consent_source" AS ENUM('dashboard', 'mobile');--> statement-breakpoint
CREATE TABLE "app"."user_consents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"purpose" "app"."consent_purpose" NOT NULL,
	"version" text NOT NULL,
	"granted" boolean NOT NULL,
	"source" "app"."consent_source" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."user_consents" ADD CONSTRAINT "user_consents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "app"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_consents_user_purpose_idx" ON "app"."user_consents" USING btree ("user_id","purpose","created_at");