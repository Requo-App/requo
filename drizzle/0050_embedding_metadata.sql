-- Additive embedding metadata. Existing rows keep NULL metadata and fall back
-- to lexical retrieval until the backfill job re-embeds them. Never dropped in
-- this migration so a rollback of the configuration change is safe.
ALTER TABLE "public"."business_memories" ADD COLUMN IF NOT EXISTS "embedding_model" text;--> statement-breakpoint
ALTER TABLE "public"."business_memories" ADD COLUMN IF NOT EXISTS "embedding_dimensions" integer;--> statement-breakpoint
ALTER TABLE "public"."business_knowledge_chunks" ADD COLUMN IF NOT EXISTS "embedding_model" text;--> statement-breakpoint
ALTER TABLE "public"."business_knowledge_chunks" ADD COLUMN IF NOT EXISTS "embedding_dimensions" integer;
