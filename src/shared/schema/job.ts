import { z } from "zod";

export const keywordSlotSchema = z.enum(["headline", "first-bullet", "skills"]);

export const jobProfileSchema = z.object({
	title: z.string().min(1),
	company: z.string().optional(),
	requiredSkills: z.array(z.string().min(1)).default([]),
	preferredSkills: z.array(z.string().min(1)).default([]),
	impliedSkills: z.array(z.string().min(1)).default([]),
	exactPhrases: z.array(z.string().min(1)).default([]),
	acronymPairs: z
		.array(
			z.object({
				full: z.string().min(1),
				short: z.string().min(1),
			}),
		)
		.default([]),
	titleVariants: z.array(z.string().min(1)).default([]),
	seniority: z.string().optional(),
	hardFilters: z.object({
		years: z.number().optional(),
		degree: z.string().optional(),
		location: z.string().optional(),
		certifications: z.array(z.string().min(1)).default([]),
	}),
	domainVocabulary: z.array(z.string().min(1)).default([]),
	ignoredSoftSkills: z.array(z.string().min(1)).default([]),
});

export const keywordPlanItemSchema = z.object({
	term: z.string().min(1),
	acronym: z.string().optional(),
	slot: keywordSlotSchema,
});

export const strategyBriefSchema = z.object({
	positioning: z.string().min(1),
	leadEvidenceIds: z.array(z.string().min(1)).min(1).max(5),
	titleStrategy: z.object({
		targetTitle: z.string().min(1),
		placement: z.literal("headline"),
	}),
	keywordPlan: z.array(keywordPlanItemSchema).default([]),
	gaps: z
		.array(
			z.object({
				skill: z.string().min(1),
				required: z.boolean(),
			}),
		)
		.default([]),
	omit: z.array(z.string().min(1)).default([]),
	pageCount: z.union([z.literal(1), z.literal(2)]),
});

export const jobSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	title: z.string().optional(),
	company: z.string().optional(),
	rawJd: z.string().min(1),
	jobProfile: jobProfileSchema.optional(),
});

export type KeywordSlot = z.infer<typeof keywordSlotSchema>;
export type JobProfile = z.infer<typeof jobProfileSchema>;
export type KeywordPlanItem = z.infer<typeof keywordPlanItemSchema>;
export type StrategyBrief = z.infer<typeof strategyBriefSchema>;
export type Job = z.infer<typeof jobSchema>;
