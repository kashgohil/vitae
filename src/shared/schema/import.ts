import { z } from "zod";

import { yearMonthSchema } from "./dates";

export const importRoleSchema = z.object({
	employer: z.string().min(1),
	title: z.string().min(1),
	startDate: yearMonthSchema,
	endDate: yearMonthSchema.nullable().optional(),
	location: z.string().optional(),
	bullets: z.array(z.string().min(1)),
});

export const importProposalSchema = z.object({
	contact: z.object({
		fullName: z.string().optional(),
		headline: z.string().optional(),
		email: z.string().optional(),
		phone: z.string().optional(),
		city: z.string().optional(),
		region: z.string().optional(),
	}),
	roles: z.array(importRoleSchema),
	education: z.array(
		z.object({
			institution: z.string().min(1),
			degree: z.string().optional(),
			field: z.string().optional(),
			startDate: yearMonthSchema.optional(),
			endDate: yearMonthSchema.optional(),
		}),
	),
	projects: z
		.array(
			z.object({
				name: z.string().min(1),
				description: z.string().optional(),
				url: z.string().optional(),
				startDate: yearMonthSchema.optional(),
				endDate: yearMonthSchema.optional(),
			}),
		)
		.default([]),
	certifications: z.array(
		z.object({
			name: z.string().min(1),
			issuer: z.string().optional(),
			date: yearMonthSchema.optional(),
		}),
	),
	skills: z.array(z.string().min(1)),
});

export type ImportProposal = z.infer<typeof importProposalSchema>;

export const importExtractorSchema = z.enum([
	"unpdf",
	"mammoth",
	"paste",
	"json",
]);
export const importParserSchema = z.enum([
	"json-resume",
	"heuristic",
	"openrouter",
]);
export const importDecisionActionSchema = z.enum([
	"confirm",
	"skip",
	"discard",
]);

export const importItemDecisionSchema = z.object({
	action: importDecisionActionSchema,
	text: z.string().optional(),
	baseline: z.string().optional(),
});

export const importApplyInputSchema = z.object({
	proposal: importProposalSchema,
	decisions: z.record(z.string(), importItemDecisionSchema),
});

export type ImportExtractor = z.infer<typeof importExtractorSchema>;
export type ImportParser = z.infer<typeof importParserSchema>;
export type ImportDecisionAction = z.infer<typeof importDecisionActionSchema>;
export type ImportItemDecision = z.infer<typeof importItemDecisionSchema>;
