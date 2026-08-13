import { z } from "zod";

export const companyRegisterSchema = z.enum(["startup", "mid", "enterprise"]);

export const evidenceResultSchema = z.object({
	metric: z.union([z.number(), z.string()]),
	baseline: z.union([z.number(), z.string()]).optional(),
	unit: z.string().optional(),
	direction: z.enum(["up", "down"]).optional(),
	source: z.literal("user"),
});

export const evidenceSchema = z.object({
	id: z.string().min(1),
	roleId: z.string().min(1),
	action: z.string().min(1),
	object: z.string().min(1),
	method: z.array(z.string().min(1)).default([]),
	constraint: z.string().optional(),
	result: evidenceResultSchema.optional(),
	skills: z.array(z.string().min(1)).default([]),
	seniorityRegister: companyRegisterSchema,
	voiceNote: z.string().optional(),
	/** Import proposals stay false until the user attests the fact. */
	confirmed: z.boolean(),
});

export type CompanyRegister = z.infer<typeof companyRegisterSchema>;
export type EvidenceResult = z.infer<typeof evidenceResultSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
