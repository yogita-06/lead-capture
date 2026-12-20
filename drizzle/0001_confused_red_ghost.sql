CREATE TABLE "rate_limit_buckets" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leads" ALTER COLUMN "consent_given" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "webhook_secret_hash" text;