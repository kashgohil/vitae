import { z } from "zod";
import { yearMonthSchema } from "./dates";
import { defaultDesign, resumeDesignSchema } from "./design";
import {
	certificationSchema,
	contactSchema,
	educationSchema,
	projectSchema,
	publicationSchema,
	skillGroupSchema,
} from "./profile";

/** A compiled line. No citation, no bullet. */
export const resumeBulletSchema = z.object({
	id: z.string().min(1),
	text: z.string().min(1),
	evidenceIds: z.array(z.string().min(1)).min(1),
	talkingPoint: z.string().optional(),
});

export const resumeRoleBlockSchema = z.object({
	roleId: z.string().min(1),
	employer: z.string().min(1),
	title: z.string().min(1),
	location: z.string().optional(),
	descriptor: z.string().optional(),
	startDate: yearMonthSchema,
	endDate: yearMonthSchema.nullable(),
	bullets: z.array(resumeBulletSchema),
	skillsUsed: z.array(z.string().min(1)).max(6),
});

export const resumeDocumentSchema = z.object({
	design: resumeDesignSchema,
	headline: z.string().min(1),
	summary: z.string().optional(),
	contact: contactSchema,
	experience: z.array(resumeRoleBlockSchema),
	projects: z.array(projectSchema.omit({ profileId: true })).default([]),
	publications: z
		.array(publicationSchema.omit({ profileId: true }))
		.default([]),
	education: z.array(educationSchema.omit({ profileId: true })),
	certifications: z.array(certificationSchema.omit({ profileId: true })),
	skills: z.array(z.string().min(1)),
	skillGroups: z
		.array(
			z.object({
				group: skillGroupSchema.optional(),
				items: z.array(z.string().min(1)),
			}),
		)
		.optional(),
});

const legacyDocumentSchema = resumeDocumentSchema
	.omit({ design: true })
	.extend({
		template: z.enum(["serif", "sans"]),
	});

export type ResumeBullet = z.infer<typeof resumeBulletSchema>;
export type ResumeRoleBlock = z.infer<typeof resumeRoleBlockSchema>;
export type ResumeDocument = z.infer<typeof resumeDocumentSchema>;

export function coerceResumeDocument(raw: unknown): ResumeDocument {
	const legacy = legacyDocumentSchema.safeParse(raw);
	if (legacy.success) {
		const { template, ...rest } = legacy.data;
		return {
			...rest,
			design: defaultDesign(template === "serif" ? "times" : "arial"),
		};
	}
	return resumeDocumentSchema.parse(raw);
}
