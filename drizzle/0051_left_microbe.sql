DROP TABLE IF EXISTS "data_exports" CASCADE;--> statement-breakpoint
ALTER TABLE "business_knowledge_chunks" ADD COLUMN IF NOT EXISTS "embedding_model" text;--> statement-breakpoint
ALTER TABLE "business_knowledge_chunks" ADD COLUMN IF NOT EXISTS "embedding_dimensions" integer;--> statement-breakpoint
ALTER TABLE "business_memories" ADD COLUMN IF NOT EXISTS "embedding_model" text;--> statement-breakpoint
ALTER TABLE "business_memories" ADD COLUMN IF NOT EXISTS "embedding_dimensions" integer;
