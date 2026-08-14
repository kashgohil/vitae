import { z } from "zod";

export const parseFieldSchema = z.object({
	name: z.string().nullable(),
	email: z.string().nullable(),
	titles: z.array(z.string()),
	employers: z.array(z.string()),
	dates: z.array(z.string()),
	skills: z.array(z.string()),
});

export const parseHealthSchema = z.object({
	ok: z.boolean(),
	extracted: parseFieldSchema,
	issues: z.array(z.string()),
});

export const skillFitStatusSchema = z.enum([
	"present",
	"present-with-recency",
	"missing",
]);

export const jobFitSchema = z.object({
	requiredSkills: z.array(
		z.object({
			skill: z.string(),
			status: skillFitStatusSchema,
		}),
	),
	preferredSkills: z.array(
		z.object({
			skill: z.string(),
			status: skillFitStatusSchema,
		}),
	),
	titleFamily: z.boolean(),
	seniorityAligned: z.boolean(),
	certifications: z.array(
		z.object({
			name: z.string(),
			present: z.boolean(),
		}),
	),
	educationMeetsFilter: z.boolean().nullable(),
	managementSignals: z.array(z.string()),
});

export const slopFingerprintSchema = z.enum([
	"round-metrics",
	"uniform-length",
	"verb-stack",
	"generic-outcome",
	"semantic-flatness",
	"hallucinated-artifact",
	"wrong-register",
	"jd-mirror",
]);

export const slopReportSchema = z.object({
	fingerprints: z.array(
		z.object({
			kind: slopFingerprintSchema,
			detail: z.string(),
		}),
	),
	missingTalkingPoints: z.array(z.string()),
});

export const auditSchema = z.object({
	parse: parseHealthSchema,
	fit: jobFitSchema,
	slop: slopReportSchema,
	gapsReviewed: z.boolean(),
});

export const readyChecklistSchema = z.object({
	parseOk: z.boolean(),
	slopClear: z.boolean(),
	requiredGaps: z.array(z.string()),
	gapsReviewed: z.boolean(),
	talkingPointsComplete: z.boolean(),
	canExport: z.boolean(),
});

export type ParseField = z.infer<typeof parseFieldSchema>;
export type ParseHealth = z.infer<typeof parseHealthSchema>;
export type SkillFitStatus = z.infer<typeof skillFitStatusSchema>;
export type JobFit = z.infer<typeof jobFitSchema>;
export type SlopFingerprint = z.infer<typeof slopFingerprintSchema>;
export type SlopReport = z.infer<typeof slopReportSchema>;
export type Audit = z.infer<typeof auditSchema>;
export type ReadyChecklist = z.infer<typeof readyChecklistSchema>;
