import { z } from "zod";
import { yearMonthSchema } from "./dates";
import { resumeDesignSchema } from "./design";
import { companyRegisterSchema } from "./evidence";

export const profileLinkSchema = z.object({
	label: z.string().min(1),
	url: z.string().url(),
});

export const contactSchema = z.object({
	fullName: z.string().min(1),
	headline: z.string().optional(),
	email: z.string().email(),
	phone: z.string().optional(),
	city: z.string().optional(),
	region: z.string().optional(),
	country: z.string().optional(),
	links: z.array(profileLinkSchema).default([]),
});

export const roleSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	employer: z.string().min(1),
	title: z.string().min(1),
	location: z.string().optional(),
	/** What the house does, as the resume says it: "Threat Intelligence Platform". */
	descriptor: z.string().optional(),
	startDate: yearMonthSchema,
	endDate: yearMonthSchema.nullable(),
	register: companyRegisterSchema,
	sortOrder: z.number().int().nonnegative(),
});

export const educationSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	institution: z.string().min(1),
	degree: z.string().optional(),
	field: z.string().optional(),
	startDate: yearMonthSchema.optional(),
	endDate: yearMonthSchema.optional(),
});

export const certificationSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	name: z.string().min(1),
	issuer: z.string().optional(),
	date: yearMonthSchema.optional(),
	url: z.string().url().optional(),
});

export const projectSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	name: z.string().min(1),
	description: z.string().optional(),
	url: z.string().url().optional(),
	startDate: yearMonthSchema.optional(),
	endDate: yearMonthSchema.optional(),
});

export const publicationSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	title: z.string().min(1),
	/** Where it appeared: a journal, a conference, a book. */
	venue: z.string().optional(),
	/** The rest of the citation: pages, publisher, place. */
	detail: z.string().optional(),
	url: z.string().url().optional(),
	date: yearMonthSchema.optional(),
});

/**
 * What a writer calls a group of skills. The four the app started with are
 * still the suggestions, but a resume that wants "Build & Performance" should
 * be able to say so.
 */
export const skillGroupSchema = z.string().min(1);

export const SUGGESTED_SKILL_GROUPS = [
	"Languages",
	"Frontend",
	"Backend",
	"Build & Performance",
	"Testing & DevOps",
] as const;

export const profileSkillSchema = z.object({
	id: z.string().min(1),
	profileId: z.string().min(1),
	name: z.string().min(1),
	group: skillGroupSchema,
});

export const profileSchema = contactSchema.extend({
	id: z.string().min(1),
	userId: z.string().min(1),
	design: resumeDesignSchema,
});

export type ProfileLink = z.infer<typeof profileLinkSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type Role = z.infer<typeof roleSchema>;
export type Publication = z.infer<typeof publicationSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Certification = z.infer<typeof certificationSchema>;
export type Project = z.infer<typeof projectSchema>;
export type SkillGroup = z.infer<typeof skillGroupSchema>;
export type ProfileSkill = z.infer<typeof profileSkillSchema>;
export type Profile = z.infer<typeof profileSchema>;
