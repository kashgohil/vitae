import { z } from "zod";

import { sectionIdSchema, templateIdSchema } from "./template";
import { type ResumeFace, resumeTypographySchema } from "./typography";

export const DEFAULT_SECTIONS = [
	"summary",
	"experience",
	"projects",
	"publications",
	"education",
	"certifications",
	"skills",
] as const satisfies readonly z.infer<typeof sectionIdSchema>[];

export const resumeDesignSchema = z.object({
	template: templateIdSchema.default("standard"),
	typography: resumeTypographySchema.default(() => ({
		face: "times" as const,
		sizePt: 10.5,
		leading: "normal" as const,
		headingCase: "caps" as const,
	})),
	sections: z.array(sectionIdSchema).default([...DEFAULT_SECTIONS]),
	paperSize: z.enum(["letter", "a4"]).default("letter"),
});

export type ResumeDesign = z.infer<typeof resumeDesignSchema>;

export function defaultDesign(face: ResumeFace = "times"): ResumeDesign {
	return {
		template: "standard",
		typography: {
			face,
			sizePt: 10.5,
			leading: "normal",
			headingCase: "caps",
		},
		sections: [...DEFAULT_SECTIONS],
		paperSize: "letter",
	};
}

export const DEFAULT_DESIGN: ResumeDesign = defaultDesign();

export function resolveDesign(
	...candidates: Array<ResumeDesign | null | undefined>
): ResumeDesign {
	for (const candidate of candidates) {
		if (candidate) return candidate;
	}
	return defaultDesign();
}
