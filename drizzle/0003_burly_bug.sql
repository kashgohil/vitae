ALTER TABLE "jobs" ADD COLUMN "design" jsonb;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "design" jsonb DEFAULT '{"template":"standard","typography":{"face":"times","sizePt":10.5,"leading":"normal","headingCase":"caps"},"sections":["summary","experience","education","certifications","skills"],"paperSize":"letter"}'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "document_versions"
SET "document" = ("document" - 'template') || jsonb_build_object(
	'design',
	'{"template":"standard","typography":{"face":"times","sizePt":10.5,"leading":"normal","headingCase":"caps"},"sections":["summary","experience","education","certifications","skills"],"paperSize":"letter"}'::jsonb
)
WHERE "document"->>'template' = 'serif';--> statement-breakpoint
UPDATE "document_versions"
SET "document" = ("document" - 'template') || jsonb_build_object(
	'design',
	'{"template":"standard","typography":{"face":"arial","sizePt":10.5,"leading":"normal","headingCase":"caps"},"sections":["summary","experience","education","certifications","skills"],"paperSize":"letter"}'::jsonb
)
WHERE "document"->>'template' = 'sans';