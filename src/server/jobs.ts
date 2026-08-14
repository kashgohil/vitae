import { and, desc, eq, isNull } from "drizzle-orm";

import {
	type JobProfile,
	type ResumeDesign,
	resumeDesignSchema,
	type StrategyBrief,
} from "#/shared";
import { draftBrief } from "#/shared/brief";

import { analyzeJob } from "./analyze-job";
import { loadBank, requireProfile } from "./bank";
import { db } from "./db";
import { documentVersions, jobs, profiles, strategyBriefs } from "./db/schema";
import { requireUser } from "./session";

function newId() {
	return crypto.randomUUID();
}

export type JobRecord = {
	id: string;
	title?: string;
	company?: string;
	rawJd: string;
	jobProfile?: JobProfile;
	design: ResumeDesign | null;
	createdAt: string;
	updatedAt: string;
	draftReady: boolean;
	brief: {
		id: string;
		content: StrategyBrief;
		approvedAt: string | null;
	} | null;
	analysisSource?: "openrouter" | "heuristic";
};

export async function listJobs() {
	const user = await requireUser();
	const profile = await db.query.profiles.findFirst({
		where: eq(profiles.userId, user.id),
	});
	if (!profile) return [];
	const rows = await db.query.jobs.findMany({
		where: and(eq(jobs.profileId, profile.id), isNull(jobs.deletedAt)),
		orderBy: [desc(jobs.createdAt)],
		with: {
			briefs: {
				orderBy: [desc(strategyBriefs.createdAt)],
			},
			versions: {
				orderBy: [desc(documentVersions.createdAt)],
				limit: 1,
				columns: {
					ready: true,
					createdAt: true,
				},
			},
		},
	});
	return rows.map((row) => toRecord(row));
}

export async function getJob(id: string) {
	const profile = await requireProfile();
	const row = await db.query.jobs.findFirst({
		where: and(
			eq(jobs.id, id),
			eq(jobs.profileId, profile.id),
			isNull(jobs.deletedAt),
		),
		with: {
			briefs: {
				orderBy: [desc(strategyBriefs.createdAt)],
			},
			versions: {
				orderBy: [desc(documentVersions.createdAt)],
				limit: 1,
				columns: {
					ready: true,
					createdAt: true,
				},
			},
		},
	});
	if (!row) throw new Error("Job not found.");
	return toRecord(row);
}

function toRecord(
	row: typeof jobs.$inferSelect & {
		briefs?: Array<typeof strategyBriefs.$inferSelect>;
		versions?: Array<{ ready: boolean; createdAt: Date }>;
	},
): JobRecord {
	const brief = row.briefs?.[0];
	const version = row.versions?.[0];
	const latest = [row.updatedAt, brief?.updatedAt, version?.createdAt]
		.filter((value): value is Date => Boolean(value))
		.sort((left, right) => right.getTime() - left.getTime())[0];
	return {
		id: row.id,
		title: row.title ?? undefined,
		company: row.company ?? undefined,
		rawJd: row.rawJd,
		jobProfile: row.jobProfile ?? undefined,
		design: row.design ? resumeDesignSchema.parse(row.design) : null,
		createdAt: row.createdAt.toISOString(),
		updatedAt: (latest ?? row.updatedAt).toISOString(),
		draftReady: version?.ready ?? false,
		brief: brief
			? {
					id: brief.id,
					content: brief.content,
					approvedAt: brief.approvedAt?.toISOString() ?? null,
				}
			: null,
	};
}

export async function createAnalyzedJob(rawJd: string) {
	const profile = await requireProfile();
	const bank = await loadBank();
	if (!bank) throw new Error("Save contact details first.");

	const { profile: jobProfile, source } = await analyzeJob(rawJd);
	const brief = draftBrief(bank, jobProfile);
	const jobId = newId();
	const briefId = newId();

	await db.insert(jobs).values({
		id: jobId,
		profileId: profile.id,
		title: jobProfile.title,
		company: jobProfile.company,
		rawJd,
		jobProfile,
	});
	await db.insert(strategyBriefs).values({
		id: briefId,
		jobId,
		content: brief,
	});

	const record = await getJob(jobId);
	return { ...record, analysisSource: source };
}

export async function refreshBrief(jobId: string) {
	const bank = await loadBank();
	if (!bank) throw new Error("Save contact details first.");
	const job = await getJob(jobId);
	if (!job.jobProfile) throw new Error("Job has no analysis yet.");
	const content = draftBrief(bank, job.jobProfile);
	if (job.brief) {
		await db
			.update(strategyBriefs)
			.set({ content, approvedAt: null })
			.where(eq(strategyBriefs.id, job.brief.id));
	} else {
		await db.insert(strategyBriefs).values({
			id: newId(),
			jobId,
			content,
		});
	}
	return getJob(jobId);
}

export async function saveBrief(
	jobId: string,
	patch: Partial<Pick<StrategyBrief, "positioning" | "omit" | "pageCount">>,
) {
	const job = await getJob(jobId);
	if (!job.brief) throw new Error("No brief to edit.");
	const content = {
		...job.brief.content,
		positioning: patch.positioning?.trim() || job.brief.content.positioning,
		omit: patch.omit ?? job.brief.content.omit,
		pageCount: patch.pageCount ?? job.brief.content.pageCount,
	};
	await db
		.update(strategyBriefs)
		.set({ content, approvedAt: null })
		.where(eq(strategyBriefs.id, job.brief.id));
	return getJob(jobId);
}

export async function approveBrief(jobId: string) {
	const job = await getJob(jobId);
	if (!job.brief) throw new Error("No brief to approve.");
	await db
		.update(strategyBriefs)
		.set({ approvedAt: new Date() })
		.where(eq(strategyBriefs.id, job.brief.id));
	return getJob(jobId);
}

export async function deleteJob(id: string) {
	const profile = await requireProfile();
	await db
		.update(jobs)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(jobs.id, id),
				eq(jobs.profileId, profile.id),
				isNull(jobs.deletedAt),
			),
		);
}

export async function saveJobDesign(jobId: string, design: ResumeDesign) {
	const job = await getJob(jobId);
	await db.update(jobs).set({ design }).where(eq(jobs.id, job.id));
}

export async function restoreJob(id: string) {
	const profile = await requireProfile();
	const row = await db.query.jobs.findFirst({
		where: and(eq(jobs.id, id), eq(jobs.profileId, profile.id)),
	});
	if (!row) throw new Error("Job not found.");
	await db.update(jobs).set({ deletedAt: null }).where(eq(jobs.id, id));
}
