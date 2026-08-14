import { and, desc, eq } from "drizzle-orm";

import type { JobProfile, StrategyBrief } from "#/shared";
import { draftBrief } from "#/shared/brief";

import { analyzeJob } from "./analyze-job";
import { loadBank, requireProfile } from "./bank";
import { db } from "./db";
import { jobs, profiles, strategyBriefs } from "./db/schema";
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
	createdAt: string;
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
		where: eq(jobs.profileId, profile.id),
		orderBy: [desc(jobs.createdAt)],
		with: {
			briefs: {
				orderBy: [desc(strategyBriefs.createdAt)],
			},
		},
	});
	return rows.map((row) => toRecord(row));
}

export async function getJob(id: string) {
	const profile = await requireProfile();
	const row = await db.query.jobs.findFirst({
		where: and(eq(jobs.id, id), eq(jobs.profileId, profile.id)),
		with: {
			briefs: {
				orderBy: [desc(strategyBriefs.createdAt)],
			},
		},
	});
	if (!row) throw new Error("Job not found.");
	return toRecord(row);
}

function toRecord(
	row: typeof jobs.$inferSelect & {
		briefs?: Array<typeof strategyBriefs.$inferSelect>;
	},
): JobRecord {
	const brief = row.briefs?.[0];
	return {
		id: row.id,
		title: row.title ?? undefined,
		company: row.company ?? undefined,
		rawJd: row.rawJd,
		jobProfile: row.jobProfile ?? undefined,
		createdAt: row.createdAt.toISOString(),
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
		.delete(jobs)
		.where(and(eq(jobs.id, id), eq(jobs.profileId, profile.id)));
}
