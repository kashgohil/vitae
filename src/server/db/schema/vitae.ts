import { relations } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

import type {
	Audit,
	CompanyRegister,
	EvidenceResult,
	JobProfile,
	ProfileLink,
	ResumeDesign,
	ResumeDocument,
	SkillGroup,
	StrategyBrief,
} from "../../../shared";
import { DEFAULT_DESIGN } from "../../../shared/schema/design";

import { user } from "./auth";

export const companyRegisterEnum = pgEnum("company_register", [
	"startup",
	"mid",
	"enterprise",
]);

export const skillGroupEnum = pgEnum("skill_group", [
	"technical",
	"tools",
	"methodologies",
	"languages",
]);

export const profiles = pgTable(
	"profiles",
	{
		id: text("id").primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		fullName: text("full_name").notNull(),
		headline: text("headline"),
		email: text("email").notNull(),
		phone: text("phone"),
		city: text("city"),
		region: text("region"),
		country: text("country"),
		links: jsonb("links").$type<ProfileLink[]>().notNull().default([]),
		design: jsonb("design")
			.$type<ResumeDesign>()
			.notNull()
			.default(DEFAULT_DESIGN),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(table) => [uniqueIndex("profiles_userId_idx").on(table.userId)],
);

export const roles = pgTable(
	"roles",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		employer: text("employer").notNull(),
		title: text("title").notNull(),
		location: text("location"),
		descriptor: text("descriptor"),
		startDate: text("start_date").notNull(),
		endDate: text("end_date"),
		register: companyRegisterEnum("register")
			.$type<CompanyRegister>()
			.notNull(),
		sortOrder: integer("sort_order").notNull().default(0),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("roles_profileId_idx").on(table.profileId)],
);

export const evidence = pgTable(
	"evidence",
	{
		id: text("id").primaryKey(),
		roleId: text("role_id")
			.notNull()
			.references(() => roles.id, { onDelete: "cascade" }),
		action: text("action").notNull(),
		object: text("object").notNull(),
		method: jsonb("method").$type<string[]>().notNull().default([]),
		constraintNote: text("constraint_note"),
		result: jsonb("result").$type<EvidenceResult>(),
		skills: jsonb("skills").$type<string[]>().notNull().default([]),
		seniorityRegister: companyRegisterEnum("seniority_register")
			.$type<CompanyRegister>()
			.notNull(),
		voiceNote: text("voice_note"),
		confirmed: boolean("confirmed").notNull().default(false),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [
		index("evidence_roleId_idx").on(table.roleId),
		index("evidence_confirmed_idx").on(table.confirmed),
	],
);

export const education = pgTable(
	"education",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		institution: text("institution").notNull(),
		degree: text("degree"),
		field: text("field"),
		startDate: text("start_date"),
		endDate: text("end_date"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("education_profileId_idx").on(table.profileId)],
);

export const certifications = pgTable(
	"certifications",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		issuer: text("issuer"),
		date: text("date"),
		url: text("url"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("certifications_profileId_idx").on(table.profileId)],
);

export const projects = pgTable(
	"projects",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		description: text("description"),
		url: text("url"),
		startDate: text("start_date"),
		endDate: text("end_date"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("projects_profileId_idx").on(table.profileId)],
);

export const publications = pgTable(
	"publications",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		title: text("title").notNull(),
		venue: text("venue"),
		detail: text("detail"),
		url: text("url"),
		date: text("date"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("publications_profileId_idx").on(table.profileId)],
);

export const profileSkills = pgTable(
	"profile_skills",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		group: skillGroupEnum("group").$type<SkillGroup>().notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [
		index("profile_skills_profileId_idx").on(table.profileId),
		uniqueIndex("profile_skills_profile_name_idx").on(
			table.profileId,
			table.name,
		),
	],
);

export const jobs = pgTable(
	"jobs",
	{
		id: text("id").primaryKey(),
		profileId: text("profile_id")
			.notNull()
			.references(() => profiles.id, { onDelete: "cascade" }),
		title: text("title"),
		company: text("company"),
		rawJd: text("raw_jd").notNull(),
		jobProfile: jsonb("job_profile").$type<JobProfile>(),
		design: jsonb("design").$type<ResumeDesign>(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		deletedAt: timestamp("deleted_at"),
	},
	(table) => [index("jobs_profileId_idx").on(table.profileId)],
);

export const strategyBriefs = pgTable(
	"strategy_briefs",
	{
		id: text("id").primaryKey(),
		jobId: text("job_id")
			.notNull()
			.references(() => jobs.id, { onDelete: "cascade" }),
		content: jsonb("content").$type<StrategyBrief>().notNull(),
		approvedAt: timestamp("approved_at"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(table) => [index("strategy_briefs_jobId_idx").on(table.jobId)],
);

export const documentVersions = pgTable(
	"document_versions",
	{
		id: text("id").primaryKey(),
		jobId: text("job_id")
			.notNull()
			.references(() => jobs.id, { onDelete: "cascade" }),
		document: jsonb("document").$type<ResumeDocument>().notNull(),
		audit: jsonb("audit").$type<Audit>(),
		ready: boolean("ready").notNull().default(false),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => [index("document_versions_jobId_idx").on(table.jobId)],
);

export const profilesRelations = relations(profiles, ({ one, many }) => ({
	user: one(user, {
		fields: [profiles.userId],
		references: [user.id],
	}),
	roles: many(roles),
	education: many(education),
	certifications: many(certifications),
	projects: many(projects),
	publications: many(publications),
	skills: many(profileSkills),
	jobs: many(jobs),
}));

export const rolesRelations = relations(roles, ({ one, many }) => ({
	profile: one(profiles, {
		fields: [roles.profileId],
		references: [profiles.id],
	}),
	evidence: many(evidence),
}));

export const evidenceRelations = relations(evidence, ({ one }) => ({
	role: one(roles, {
		fields: [evidence.roleId],
		references: [roles.id],
	}),
}));

export const educationRelations = relations(education, ({ one }) => ({
	profile: one(profiles, {
		fields: [education.profileId],
		references: [profiles.id],
	}),
}));

export const certificationsRelations = relations(certifications, ({ one }) => ({
	profile: one(profiles, {
		fields: [certifications.profileId],
		references: [profiles.id],
	}),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
	profile: one(profiles, {
		fields: [projects.profileId],
		references: [profiles.id],
	}),
}));

export const publicationsRelations = relations(publications, ({ one }) => ({
	profile: one(profiles, {
		fields: [publications.profileId],
		references: [profiles.id],
	}),
}));

export const profileSkillsRelations = relations(profileSkills, ({ one }) => ({
	profile: one(profiles, {
		fields: [profileSkills.profileId],
		references: [profiles.id],
	}),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
	profile: one(profiles, {
		fields: [jobs.profileId],
		references: [profiles.id],
	}),
	briefs: many(strategyBriefs),
	versions: many(documentVersions),
}));

export const strategyBriefsRelations = relations(strategyBriefs, ({ one }) => ({
	job: one(jobs, {
		fields: [strategyBriefs.jobId],
		references: [jobs.id],
	}),
}));

export const documentVersionsRelations = relations(
	documentVersions,
	({ one }) => ({
		job: one(jobs, {
			fields: [documentVersions.jobId],
			references: [jobs.id],
		}),
	}),
);
