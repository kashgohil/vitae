import { and, asc, desc, eq, isNull } from "drizzle-orm";
import {
	type CompanyRegister,
	defaultDesign,
	type EvidenceResult,
	type ProfileLink,
	type ResumeDesign,
	resumeDesignSchema,
	type SectionId,
	type SkillGroup,
} from "#/shared";
import type { Bank } from "#/shared/compile";
import { skillsMatch } from "#/shared/skills";

import { db } from "./db";
import {
	certifications,
	education,
	evidence,
	profileSkills,
	profiles,
	projects,
	publications,
	roles,
} from "./db/schema";
import { requireUser } from "./session";

function newId() {
	return crypto.randomUUID();
}

function toEvidence(row: typeof evidence.$inferSelect) {
	return {
		id: row.id,
		roleId: row.roleId,
		action: row.action,
		object: row.object,
		method: row.method,
		constraint: row.constraintNote ?? undefined,
		result: row.result ?? undefined,
		skills: row.skills,
		seniorityRegister: row.seniorityRegister,
		voiceNote: row.voiceNote ?? undefined,
		confirmed: row.confirmed,
	};
}

export async function loadBank(): Promise<Bank | null> {
	const user = await requireUser();
	const profile = await db.query.profiles.findFirst({
		where: eq(profiles.userId, user.id),
	});
	if (!profile) return null;

	const [
		roleRows,
		educationRows,
		projectRows,
		publicationRows,
		certRows,
		skillRows,
	] = await Promise.all([
		db.query.roles.findMany({
			where: and(eq(roles.profileId, profile.id), isNull(roles.deletedAt)),
			orderBy: [desc(roles.startDate), asc(roles.sortOrder)],
			with: {
				evidence: {
					where: isNull(evidence.deletedAt),
					orderBy: [asc(evidence.createdAt)],
				},
			},
		}),
		db.query.education.findMany({
			where: and(
				eq(education.profileId, profile.id),
				isNull(education.deletedAt),
			),
			orderBy: [desc(education.endDate)],
		}),
		db.query.projects.findMany({
			where: and(
				eq(projects.profileId, profile.id),
				isNull(projects.deletedAt),
			),
			orderBy: [desc(projects.endDate), desc(projects.startDate)],
		}),
		db.query.publications.findMany({
			where: and(
				eq(publications.profileId, profile.id),
				isNull(publications.deletedAt),
			),
			orderBy: [desc(publications.date)],
		}),
		db.query.certifications.findMany({
			where: and(
				eq(certifications.profileId, profile.id),
				isNull(certifications.deletedAt),
			),
			orderBy: [desc(certifications.date)],
		}),
		db.query.profileSkills.findMany({
			where: and(
				eq(profileSkills.profileId, profile.id),
				isNull(profileSkills.deletedAt),
			),
			orderBy: [asc(profileSkills.name)],
		}),
	]);

	return {
		profile: {
			id: profile.id,
			userId: profile.userId,
			fullName: profile.fullName,
			headline: profile.headline ?? undefined,
			email: profile.email,
			phone: profile.phone ?? undefined,
			city: profile.city ?? undefined,
			region: profile.region ?? undefined,
			country: profile.country ?? undefined,
			links: profile.links,
			design: resumeDesignSchema.parse(profile.design ?? {}),
		},
		roles: roleRows.map((role) => ({
			id: role.id,
			profileId: role.profileId,
			employer: role.employer,
			title: role.title,
			location: role.location ?? undefined,
			descriptor: role.descriptor ?? undefined,
			startDate: role.startDate,
			endDate: role.endDate,
			register: role.register,
			sortOrder: role.sortOrder,
			evidence: role.evidence.map(toEvidence),
		})),
		education: educationRows.map((item) => ({
			id: item.id,
			profileId: item.profileId,
			institution: item.institution,
			degree: item.degree ?? undefined,
			field: item.field ?? undefined,
			startDate: item.startDate ?? undefined,
			endDate: item.endDate ?? undefined,
		})),
		projects: projectRows.map((item) => ({
			id: item.id,
			profileId: item.profileId,
			name: item.name,
			description: item.description ?? undefined,
			url: item.url ?? undefined,
			startDate: item.startDate ?? undefined,
			endDate: item.endDate ?? undefined,
		})),
		publications: publicationRows.map((item) => ({
			id: item.id,
			profileId: item.profileId,
			title: item.title,
			venue: item.venue ?? undefined,
			detail: item.detail ?? undefined,
			url: item.url ?? undefined,
			date: item.date ?? undefined,
		})),
		certifications: certRows.map((item) => ({
			id: item.id,
			profileId: item.profileId,
			name: item.name,
			issuer: item.issuer ?? undefined,
			date: item.date ?? undefined,
			url: item.url ?? undefined,
		})),
		skills: skillRows.map((item) => ({
			id: item.id,
			profileId: item.profileId,
			name: item.name,
			group: item.group,
		})),
	};
}

export async function requireProfile() {
	const user = await requireUser();
	const profile = await db.query.profiles.findFirst({
		where: eq(profiles.userId, user.id),
	});
	if (!profile) {
		throw new Error("Save contact details before adding experience.");
	}
	return profile;
}

async function requireOwnedRole(roleId: string, includeDeleted = false) {
	const profile = await requireProfile();
	const role = await db.query.roles.findFirst({
		where: includeDeleted
			? and(eq(roles.id, roleId), eq(roles.profileId, profile.id))
			: and(
					eq(roles.id, roleId),
					eq(roles.profileId, profile.id),
					isNull(roles.deletedAt),
				),
	});
	if (!role) throw new Error("Role not found.");
	return { profile, role };
}

async function requireOwnedEvidence(id: string, includeDeleted = false) {
	const row = await db.query.evidence.findFirst({
		where: includeDeleted
			? eq(evidence.id, id)
			: and(eq(evidence.id, id), isNull(evidence.deletedAt)),
	});
	if (!row) throw new Error("Fact not found.");
	await requireOwnedRole(row.roleId, includeDeleted);
	return row;
}

export async function saveProfileDesign(design: ResumeDesign) {
	const profile = await requireProfile();
	await db.update(profiles).set({ design }).where(eq(profiles.id, profile.id));
}

export async function saveContact(input: {
	fullName: string;
	headline?: string;
	email: string;
	phone?: string;
	city?: string;
	region?: string;
	country?: string;
	links: ProfileLink[];
	paperSize?: ResumeDesign["paperSize"];
}) {
	const user = await requireUser();
	const existing = await db.query.profiles.findFirst({
		where: eq(profiles.userId, user.id),
	});
	if (existing) {
		await db
			.update(profiles)
			.set({
				fullName: input.fullName,
				headline: input.headline,
				email: input.email,
				phone: input.phone,
				city: input.city,
				region: input.region,
				country: input.country,
				links: input.links,
			})
			.where(eq(profiles.id, existing.id));
		return existing.id;
	}
	const id = newId();
	const design = defaultDesign();
	if (input.paperSize) design.paperSize = input.paperSize;
	await db.insert(profiles).values({
		id,
		userId: user.id,
		fullName: input.fullName,
		headline: input.headline,
		email: input.email,
		phone: input.phone,
		city: input.city,
		region: input.region,
		country: input.country,
		links: input.links,
		design,
	});
	return id;
}

export async function addRole(input: {
	employer: string;
	title: string;
	location?: string;
	descriptor?: string;
	startDate: string;
	endDate?: string | null;
	register: CompanyRegister;
}) {
	const profile = await requireProfile();
	const id = newId();
	await db.insert(roles).values({
		id,
		profileId: profile.id,
		employer: input.employer,
		title: input.title,
		location: input.location,
		descriptor: input.descriptor,
		startDate: input.startDate,
		endDate: input.endDate ?? null,
		register: input.register,
	});
	return id;
}

export async function updateRole(input: {
	id: string;
	employer: string;
	title: string;
	location?: string;
	descriptor?: string;
	startDate: string;
	endDate?: string | null;
	register: CompanyRegister;
}) {
	const { role } = await requireOwnedRole(input.id);
	await db
		.update(roles)
		.set({
			employer: input.employer,
			title: input.title,
			location: input.location,
			descriptor: input.descriptor,
			startDate: input.startDate,
			endDate: input.endDate ?? null,
			register: input.register,
		})
		.where(eq(roles.id, role.id));
}

export async function deleteRole(id: string) {
	const { role } = await requireOwnedRole(id);
	await db
		.update(roles)
		.set({ deletedAt: new Date() })
		.where(eq(roles.id, role.id));
}

export async function restoreRole(id: string) {
	const { role } = await requireOwnedRole(id, true);
	await db.update(roles).set({ deletedAt: null }).where(eq(roles.id, role.id));
}

export async function addEvidence(input: {
	roleId: string;
	action: string;
	object: string;
	method: string[];
	constraint?: string;
	result?: EvidenceResult;
	skills: string[];
	voiceNote?: string;
	confirmed: boolean;
}) {
	const { role } = await requireOwnedRole(input.roleId);
	const id = newId();
	await db.insert(evidence).values({
		id,
		roleId: role.id,
		action: input.action,
		object: input.object,
		method: input.method,
		constraintNote: input.constraint,
		result: input.result,
		skills: input.skills,
		seniorityRegister: role.register,
		voiceNote: input.voiceNote,
		confirmed: input.confirmed,
	});
	return id;
}

export async function updateEvidence(input: {
	id: string;
	action: string;
	object: string;
	method: string[];
	constraint?: string;
	result?: EvidenceResult;
	skills: string[];
	voiceNote?: string;
	confirmed: boolean;
}) {
	const row = await requireOwnedEvidence(input.id);
	await db
		.update(evidence)
		.set({
			action: input.action,
			object: input.object,
			method: input.method,
			constraintNote: input.constraint,
			result: input.result,
			skills: input.skills,
			voiceNote: input.voiceNote,
			confirmed: input.confirmed,
		})
		.where(eq(evidence.id, row.id));
}

export async function deleteEvidence(id: string) {
	const row = await requireOwnedEvidence(id);
	await db
		.update(evidence)
		.set({ deletedAt: new Date() })
		.where(eq(evidence.id, row.id));
}

export async function restoreEvidence(id: string) {
	const row = await requireOwnedEvidence(id, true);
	await db
		.update(evidence)
		.set({ deletedAt: null })
		.where(eq(evidence.id, row.id));
}

export async function addEducation(input: {
	institution: string;
	degree?: string;
	field?: string;
	startDate?: string;
	endDate?: string;
}) {
	const profile = await requireProfile();
	const id = newId();
	await db.insert(education).values({
		id,
		profileId: profile.id,
		...input,
	});
	return id;
}

export async function updateEducation(input: {
	id: string;
	institution: string;
	degree?: string;
	field?: string;
	startDate?: string;
	endDate?: string;
}) {
	const profile = await requireProfile();
	const row = await db.query.education.findFirst({
		where: and(
			eq(education.id, input.id),
			eq(education.profileId, profile.id),
			isNull(education.deletedAt),
		),
	});
	if (!row) throw new Error("Education not found.");
	await db
		.update(education)
		.set({
			institution: input.institution,
			degree: input.degree ?? null,
			field: input.field ?? null,
			startDate: input.startDate ?? null,
			endDate: input.endDate ?? null,
		})
		.where(eq(education.id, row.id));
}

export async function deleteEducation(id: string) {
	const profile = await requireProfile();
	const row = await db.query.education.findFirst({
		where: and(
			eq(education.id, id),
			eq(education.profileId, profile.id),
			isNull(education.deletedAt),
		),
	});
	if (!row) throw new Error("Education not found.");
	await db
		.update(education)
		.set({ deletedAt: new Date() })
		.where(eq(education.id, row.id));
}

export async function restoreEducation(id: string) {
	const profile = await requireProfile();
	const row = await db.query.education.findFirst({
		where: and(eq(education.id, id), eq(education.profileId, profile.id)),
	});
	if (!row) throw new Error("Education not found.");
	await db
		.update(education)
		.set({ deletedAt: null })
		.where(eq(education.id, row.id));
}

export async function addProject(input: {
	name: string;
	description?: string;
	url?: string;
	startDate?: string;
	endDate?: string;
}) {
	const profile = await requireProfile();
	const id = newId();
	await db.insert(projects).values({
		id,
		profileId: profile.id,
		...input,
	});
	const design = resumeDesignSchema.parse(profile.design ?? {});
	if (!design.sections.includes("projects")) {
		await db
			.update(profiles)
			.set({
				design: {
					...design,
					sections: insertSection(design.sections, "projects", "experience"),
				},
			})
			.where(eq(profiles.id, profile.id));
	}
	return id;
}

function insertSection(
	sections: SectionId[],
	id: SectionId,
	after: SectionId,
): SectionId[] {
	if (sections.includes(id)) return sections;
	const index = sections.indexOf(after);
	const next = [...sections];
	if (index < 0) next.push(id);
	else next.splice(index + 1, 0, id);
	return next;
}

export async function updateProject(input: {
	id: string;
	name: string;
	description?: string;
	url?: string;
	startDate?: string;
	endDate?: string;
}) {
	const profile = await requireProfile();
	const row = await db.query.projects.findFirst({
		where: and(
			eq(projects.id, input.id),
			eq(projects.profileId, profile.id),
			isNull(projects.deletedAt),
		),
	});
	if (!row) throw new Error("Project not found.");
	await db
		.update(projects)
		.set({
			name: input.name,
			description: input.description ?? null,
			url: input.url ?? null,
			startDate: input.startDate ?? null,
			endDate: input.endDate ?? null,
		})
		.where(eq(projects.id, row.id));
}

export async function deleteProject(id: string) {
	const profile = await requireProfile();
	const row = await db.query.projects.findFirst({
		where: and(
			eq(projects.id, id),
			eq(projects.profileId, profile.id),
			isNull(projects.deletedAt),
		),
	});
	if (!row) throw new Error("Project not found.");
	await db
		.update(projects)
		.set({ deletedAt: new Date() })
		.where(eq(projects.id, row.id));
}

export async function restoreProject(id: string) {
	const profile = await requireProfile();
	const row = await db.query.projects.findFirst({
		where: and(eq(projects.id, id), eq(projects.profileId, profile.id)),
	});
	if (!row) throw new Error("Project not found.");
	await db
		.update(projects)
		.set({ deletedAt: null })
		.where(eq(projects.id, row.id));
}

export async function addPublication(input: {
	title: string;
	venue?: string;
	detail?: string;
	url?: string;
	date?: string;
}) {
	const profile = await requireProfile();
	const id = newId();
	await db.insert(publications).values({
		id,
		profileId: profile.id,
		...input,
	});
	const design = resumeDesignSchema.parse(profile.design);
	if (!design.sections.includes("publications")) {
		await db
			.update(profiles)
			.set({
				design: {
					...design,
					sections: insertSection(design.sections, "publications", "projects"),
				},
			})
			.where(eq(profiles.id, profile.id));
	}
	return id;
}

export async function updatePublication(input: {
	id: string;
	title: string;
	venue?: string;
	detail?: string;
	url?: string;
	date?: string;
}) {
	const profile = await requireProfile();
	const row = await db.query.publications.findFirst({
		where: and(
			eq(publications.id, input.id),
			eq(publications.profileId, profile.id),
			isNull(publications.deletedAt),
		),
	});
	if (!row) throw new Error("Publication not found");
	await db
		.update(publications)
		.set({
			title: input.title,
			venue: input.venue,
			detail: input.detail,
			url: input.url,
			date: input.date,
		})
		.where(eq(publications.id, row.id));
}

export async function deletePublication(id: string) {
	const profile = await requireProfile();
	const row = await db.query.publications.findFirst({
		where: and(
			eq(publications.id, id),
			eq(publications.profileId, profile.id),
			isNull(publications.deletedAt),
		),
	});
	if (!row) throw new Error("Publication not found");
	await db
		.update(publications)
		.set({ deletedAt: new Date() })
		.where(eq(publications.id, row.id));
}

export async function restorePublication(id: string) {
	const profile = await requireProfile();
	const row = await db.query.publications.findFirst({
		where: and(eq(publications.id, id), eq(publications.profileId, profile.id)),
	});
	if (!row) throw new Error("Publication not found");
	await db
		.update(publications)
		.set({ deletedAt: null })
		.where(eq(publications.id, row.id));
}

export async function addCertification(input: {
	name: string;
	issuer?: string;
	date?: string;
	url?: string;
}) {
	const profile = await requireProfile();
	const id = newId();
	await db.insert(certifications).values({
		id,
		profileId: profile.id,
		...input,
	});
	return id;
}

export async function updateCertification(input: {
	id: string;
	name: string;
	issuer?: string;
	date?: string;
	url?: string;
}) {
	const profile = await requireProfile();
	const row = await db.query.certifications.findFirst({
		where: and(
			eq(certifications.id, input.id),
			eq(certifications.profileId, profile.id),
			isNull(certifications.deletedAt),
		),
	});
	if (!row) throw new Error("Certification not found.");
	await db
		.update(certifications)
		.set({
			name: input.name,
			issuer: input.issuer ?? null,
			date: input.date ?? null,
			url: input.url ?? null,
		})
		.where(eq(certifications.id, row.id));
}

export async function deleteCertification(id: string) {
	const profile = await requireProfile();
	const row = await db.query.certifications.findFirst({
		where: and(
			eq(certifications.id, id),
			eq(certifications.profileId, profile.id),
			isNull(certifications.deletedAt),
		),
	});
	if (!row) throw new Error("Certification not found.");
	await db
		.update(certifications)
		.set({ deletedAt: new Date() })
		.where(eq(certifications.id, row.id));
}

export async function restoreCertification(id: string) {
	const profile = await requireProfile();
	const row = await db.query.certifications.findFirst({
		where: and(
			eq(certifications.id, id),
			eq(certifications.profileId, profile.id),
		),
	});
	if (!row) throw new Error("Certification not found.");
	await db
		.update(certifications)
		.set({ deletedAt: null })
		.where(eq(certifications.id, row.id));
}

export async function addSkill(input: { name: string; group: SkillGroup }) {
	const profile = await requireProfile();
	const existing = await db.query.profileSkills.findMany({
		where: eq(profileSkills.profileId, profile.id),
	});
	const match = existing.find((item) => skillsMatch(item.name, input.name));
	if (match) {
		if (match.deletedAt) {
			await db
				.update(profileSkills)
				.set({ deletedAt: null, group: input.group })
				.where(eq(profileSkills.id, match.id));
		}
		return match.id;
	}
	const id = newId();
	await db.insert(profileSkills).values({
		id,
		profileId: profile.id,
		name: input.name,
		group: input.group,
	});
	return id;
}

export async function deleteSkill(id: string) {
	const profile = await requireProfile();
	const row = await db.query.profileSkills.findFirst({
		where: and(
			eq(profileSkills.id, id),
			eq(profileSkills.profileId, profile.id),
			isNull(profileSkills.deletedAt),
		),
	});
	if (!row) throw new Error("Skill not found.");
	await db
		.update(profileSkills)
		.set({ deletedAt: new Date() })
		.where(eq(profileSkills.id, row.id));
}

export async function restoreSkill(id: string) {
	const profile = await requireProfile();
	const row = await db.query.profileSkills.findFirst({
		where: and(
			eq(profileSkills.id, id),
			eq(profileSkills.profileId, profile.id),
		),
	});
	if (!row) throw new Error("Skill not found.");
	await db
		.update(profileSkills)
		.set({ deletedAt: null })
		.where(eq(profileSkills.id, row.id));
}
