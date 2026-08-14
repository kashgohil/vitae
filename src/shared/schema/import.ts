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
