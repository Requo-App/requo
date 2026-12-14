DROP TABLE "paymongo_checkout_intents" CASCADE;--> statement-breakpoint
ALTER TABLE "account_subscriptions" ALTER COLUMN "billing_provider" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "billing_events" ALTER COLUMN "provider" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "business_subscriptions" ALTER COLUMN "billing_provider" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "payment_attempts" ALTER COLUMN "provider" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "refunds" ALTER COLUMN "provider" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."billing_provider";--> statement-breakpoint
CREATE TYPE "public"."billing_provider" AS ENUM('polar');--> statement-breakpoint
ALTER TABLE "account_subscriptions" ALTER COLUMN "billing_provider" SET DATA TYPE "public"."billing_provider" USING (CASE WHEN "billing_provider" = 'paymongo' THEN 'polar' ELSE "billing_provider" END)::"public"."billing_provider";--> statement-breakpoint
ALTER TABLE "billing_events" ALTER COLUMN "provider" SET DATA TYPE "public"."billing_provider" USING (CASE WHEN "provider" = 'paymongo' THEN 'polar' ELSE "provider" END)::"public"."billing_provider";--> statement-breakpoint
ALTER TABLE "business_subscriptions" ALTER COLUMN "billing_provider" SET DATA TYPE "public"."billing_provider" USING (CASE WHEN "billing_provider" = 'paymongo' THEN 'polar' ELSE "billing_provider" END)::"public"."billing_provider";--> statement-breakpoint
ALTER TABLE "payment_attempts" ALTER COLUMN "provider" SET DATA TYPE "public"."billing_provider" USING (CASE WHEN "provider" = 'paymongo' THEN 'polar' ELSE "provider" END)::"public"."billing_provider";--> statement-breakpoint
ALTER TABLE "refunds" ALTER COLUMN "provider" SET DATA TYPE "public"."billing_provider" USING (CASE WHEN "provider" = 'paymongo' THEN 'polar' ELSE "provider" END)::"public"."billing_provider";--> statement-breakpoint
DROP TYPE "public"."paymongo_checkout_intent_status";
