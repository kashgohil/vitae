import { and, asc, desc, eq } from "drizzle-orm";
import type {
	CompanyRegister,
	EvidenceResult,
	ProfileLink,
	SkillGroup,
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

	const [roleRows, educationRows, certRows, skillRows] = await Promise.all([
		db.query.roles.findMany({
			where: eq(roles.profileId, profile.id),
			orderBy: [desc(roles.startDate), asc(roles.sortOrder)],
			with: {
				evidence: {
					orderBy: [asc(evidence.createdAt)],
				},
			},
		}),
		db.query.education.findMany({
			where: eq(education.profileId, profile.id),
			orderBy: [desc(education.endDate)],
		}),
		db.query.certifications.findMany({
			where: eq(certifications.profileId, profile.id),
			orderBy: [desc(certifications.date)],
		}),
		db.query.profileSkills.findMany({
			where: eq(profileSkills.profileId, profile.id),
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
		},
		roles: roleRows.map((role) => ({
			id: role.id,
			profileId: role.profileId,
			employer: role.employer,
			title: role.title,
			location: role.location ?? undefined,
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

async function requireOwnedRole(roleId: string) {
	const profile = await requireProfile();
	const role = await db.query.roles.findFirst({
		where: and(eq(roles.id, roleId), eq(roles.profileId, profile.id)),
	});
	if (!role) throw new Error("Role not found.");
	return { profile, role };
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
	});
	return id;
}

export async function addRole(input: {
	employer: string;
	title: string;
	location?: string;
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
			startDate: input.startDate,
			endDate: input.endDate ?? null,
			register: input.register,
		})
		.where(eq(roles.id, role.id));
}

export async function deleteRole(id: string) {
	const { role } = await requireOwnedRole(id);
	await db.delete(roles).where(eq(roles.id, role.id));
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
	const row = await db.query.evidence.findFirst({
		where: eq(evidence.id, input.id),
	});
	if (!row) throw new Error("Evidence not found.");
	await requireOwnedRole(row.roleId);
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
		.where(eq(evidence.id, input.id));
}

export async function deleteEvidence(id: string) {
	const row = await db.query.evidence.findFirst({
		where: eq(evidence.id, id),
	});
	if (!row) throw new Error("Evidence not found.");
	await requireOwnedRole(row.roleId);
	await db.delete(evidence).where(eq(evidence.id, id));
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

export async function deleteEducation(id: string) {
	const profile = await requireProfile();
	await db
		.delete(education)
		.where(and(eq(education.id, id), eq(education.profileId, profile.id)));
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

export async function deleteCertification(id: string) {
	const profile = await requireProfile();
	await db
		.delete(certifications)
		.where(
			and(eq(certifications.id, id), eq(certifications.profileId, profile.id)),
		);
}

export async function addSkill(input: { name: string; group: SkillGroup }) {
	const profile = await requireProfile();
	const existing = await db.query.profileSkills.findMany({
		where: eq(profileSkills.profileId, profile.id),
	});
	if (existing.some((item) => skillsMatch(item.name, input.name))) {
		return (
			existing.find((item) => skillsMatch(item.name, input.name))?.id ?? ""
		);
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
	await db
		.delete(profileSkills)
		.where(
			and(eq(profileSkills.id, id), eq(profileSkills.profileId, profile.id)),
		);
}
