CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"profile_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"url" text,
	"start_date" text,
	"end_date" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "profiles" ALTER COLUMN "design" SET DEFAULT '{"template":"standard","typography":{"face":"times","sizePt":10.5,"leading":"normal","headingCase":"caps"},"sections":["summary","experience","projects","education","certifications","skills"],"paperSize":"letter"}'::jsonb;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projects_profileId_idx" ON "projects" USING btree ("profile_id");