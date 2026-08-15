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
	"publications",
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
	header: z.enum(["stacked", "inline", "banner", "centered"]),
	rule: z.enum(["none", "underline", "full"]),
	dates: z.enum(["under", "right"]),
	/** A section label set plainly, or as an initial and small capitals. */
	heading: z.enum(["plain", "small-caps"]),
	/**
	 * How an entry opens. `joined` runs the title and the house together on one
	 * line; `split` keeps the title on the row with the date and sets the house
	 * italic underneath; `condensed` folds the whole entry into a single line.
	 */
	entry: z.enum(["joined", "split", "condensed"]),
	body: z.enum(["ragged", "justified"]),
	/** Skills as one run of commas, or one marked line per group. */
	skills: z.enum(["list", "grouped"]),
	density: z.enum(["airy", "normal", "tight"]),
	atsRisk: z.enum(["safe", "caution", "risk", "n/a"]),
	maxPages: z.number().nullable(),
	sizeRange: z.tuple([z.number(), z.number()]),
});

export type TemplateId = z.infer<typeof templateIdSchema>;
export type SectionId = z.infer<typeof sectionIdSchema>;
export type TemplateSpec = z.infer<typeof templateSpecSchema>;
