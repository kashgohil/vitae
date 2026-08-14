ALTER TABLE "certifications" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "education" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "evidence" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "profile_skills" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "roles" ADD COLUMN "deleted_at" timestamp;