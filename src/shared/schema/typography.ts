import { z } from "zod";

export const resumeFaceSchema = z.enum([
	"times",
	"arial",
	"georgia",
	"cambria",
	"calibri",
	"verdana",
	"source-serif",
	"eb-garamond",
	"newsreader",
	"ibm-plex-sans",
	"inter",
]);

export const resumeTypographySchema = z.object({
	face: resumeFaceSchema.default("times"),
	sizePt: z.number().min(9).max(12).default(10.5),
	leading: z.enum(["tight", "normal", "open"]).default("normal"),
	headingCase: z.enum(["caps", "title"]).default("caps"),
	docxFallback: resumeFaceSchema.optional(),
});

export type ResumeFace = z.infer<typeof resumeFaceSchema>;
export type ResumeTypography = z.infer<typeof resumeTypographySchema>;
