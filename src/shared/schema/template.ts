import { z } from "zod";

export const templateIdSchema = z.enum([
	"standard",
	"compact",
	"banner",
	"sidebar",
	"executive",
	"skills-first",
	"academic",
]);

export const sectionIdSchema = z.enum([
	"summary",
	"experience",
	"projects",
	"education",
	"certifications",
	"skills",
]);

export const templateSpecSchema = z.object({
	id: templateIdSchema,
	columns: z.union([z.literal(1), z.literal(2)]),
	sidebar: z
		.object({
			side: z.enum(["left", "right"]),
			widthPct: z.number().min(25).max(40),
			sections: z.array(sectionIdSchema),
		})
		.optional(),
	header: z.enum(["stacked", "inline", "banner"]),
	rule: z.enum(["none", "underline", "full"]),
	dates: z.enum(["under", "right"]),
	density: z.enum(["airy", "normal", "tight"]),
	atsRisk: z.enum(["safe", "caution", "risk", "n/a"]),
	maxPages: z.number().nullable(),
	sizeRange: z.tuple([z.number(), z.number()]),
});

export type TemplateId = z.infer<typeof templateIdSchema>;
export type SectionId = z.infer<typeof sectionIdSchema>;
export type TemplateSpec = z.infer<typeof templateSpecSchema>;
