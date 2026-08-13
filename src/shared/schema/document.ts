import { z } from "zod";
import { yearMonthSchema } from "./dates";
import { certificationSchema, contactSchema, educationSchema } from "./profile";

export const resumeTemplateSchema = z.enum(["serif", "sans"]);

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
	startDate: yearMonthSchema,
	endDate: yearMonthSchema.nullable(),
	bullets: z.array(resumeBulletSchema),
	skillsUsed: z.array(z.string().min(1)).max(6),
});

export const resumeDocumentSchema = z.object({
	template: resumeTemplateSchema,
	headline: z.string().min(1),
	summary: z.string().optional(),
	contact: contactSchema,
	experience: z.array(resumeRoleBlockSchema),
	education: z.array(educationSchema.omit({ profileId: true })),
	certifications: z.array(certificationSchema.omit({ profileId: true })),
	skills: z.array(z.string().min(1)),
});

export type ResumeTemplate = z.infer<typeof resumeTemplateSchema>;
export type ResumeBullet = z.infer<typeof resumeBulletSchema>;
export type ResumeRoleBlock = z.infer<typeof resumeRoleBlockSchema>;
export type ResumeDocument = z.infer<typeof resumeDocumentSchema>;
