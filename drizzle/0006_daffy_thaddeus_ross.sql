CREATE TABLE "publications" (
	"id" text PRIMARY KEY NOT NULL,
	"profile_id" text NOT NULL,
	"title" text NOT NULL,
	"venue" text,
	"detail" text,
	"url" text,
	"date" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "profiles" ALTER COLUMN "design" SET DEFAULT '{"template":"standard","typography":{"face":"times","sizePt":10.5,"leading":"normal","headingCase":"caps"},"sections":["summary","experience","projects","publications","education","certifications","skills"],"paperSize":"letter"}'::jsonb;--> statement-breakpoint
ALTER TABLE "publications" ADD CONSTRAINT "publications_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "publications_profileId_idx" ON "publications" USING btree ("profile_id");