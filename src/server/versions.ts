import { desc, eq } from "drizzle-orm";
import {
	type Audit,
	coerceResumeDocument,
	type ReadyChecklist,
	type ResumeDesign,
	type ResumeDocument,
	resolveDesign,
} from "#/shared";
import { type Bank, compileForBrief } from "#/shared/compile";
import { rewriteError } from "#/shared/lint";

import { auditDocument } from "./audit";
import { loadBank, requireProfile } from "./bank";
import { db } from "./db";
import { documentVersions } from "./db/schema";
import { getJob } from "./jobs";
import { maybeRewriteBullet } from "./writer";

function newId() {
	return crypto.randomUUID();
}

export type VersionRecord = {
	id: string;
	jobId: string;
	document: ResumeDocument;
	ready: boolean;
	createdAt: string;
	audit: Audit;
	checklist: ReadyChecklist;
};

function hydrateDocument(
	row: typeof documentVersions.$inferSelect,
	jobDesign: ResumeDesign | null,
	profileDesign: ResumeDesign | undefined,
): ResumeDocument {
	const stored = coerceResumeDocument(row.document);
	return {
		...stored,
		design: resolveDesign(jobDesign, stored.design, profileDesign),
	};
}

async function toRecord(
	row: typeof documentVersions.$inferSelect,
	jobProfile: Parameters<typeof auditDocument>[0]["jobProfile"],
	jd: string,
	document: ResumeDocument,
): Promise<VersionRecord> {
	const { audit, checklist } = await auditDocument({
		document,
		jd,
		jobProfile,
		gapsReviewed: row.audit?.gapsReviewed ?? false,
	});
	return {
		id: row.id,
		jobId: row.jobId,
		document,
		ready: row.ready,
		createdAt: row.createdAt.toISOString(),
		audit,
		checklist,
	};
}

export async function latestVersion(jobId: string) {
	const job = await getJob(jobId);
	const profile = await requireProfile();
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.jobId, jobId),
		orderBy: [desc(documentVersions.createdAt)],
	});
	if (!row) return null;
	const document = hydrateDocument(row, job.design, profile.design);
	return toRecord(row, job.jobProfile, job.rawJd, document);
}

async function applyWriter(bank: Bank, document: ResumeDocument, jd: string) {
	const evidenceById = new Map(
		bank.roles.flatMap((role) =>
			role.evidence.map((item) => [item.id, item] as const),
		),
	);
	const experience = [];
	for (const role of document.experience) {
		const bullets = [];
		for (const bullet of role.bullets) {
			const evidence = evidenceById.get(bullet.evidenceIds[0] ?? "");
			if (!evidence) {
				bullets.push(bullet);
				continue;
			}
			const text = await maybeRewriteBullet(evidence, jd);
			bullets.push({ ...bullet, text });
		}
		experience.push({ ...role, bullets });
	}
	return { ...document, experience };
}

export async function compileVersion(
	jobId: string,
	design: ResumeDesign | undefined,
	rewrite: boolean,
) {
	const job = await getJob(jobId);
	if (!job.brief?.approvedAt) {
		throw new Error("Approve the strategy brief before compiling a draft.");
	}
	if (!job.jobProfile) throw new Error("Job has no analysis.");
	const bank = await loadBank();
	if (!bank) throw new Error("Save contact details first.");

	const previous = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.jobId, jobId),
		orderBy: [desc(documentVersions.createdAt)],
	});
	const previousDesign = previous
		? coerceResumeDocument(previous.document).design
		: undefined;
	const resolved = resolveDesign(
		design,
		job.design,
		previousDesign,
		bank.profile.design,
	);

	let document = compileForBrief(bank, job.brief.content, resolved);
	if (rewrite) {
		document = await applyWriter(bank, document, job.rawJd);
	}

	const { audit } = await auditDocument({
		document,
		jd: job.rawJd,
		jobProfile: job.jobProfile,
		gapsReviewed: false,
	});
	const id = newId();
	await db.insert(documentVersions).values({
		id,
		jobId,
		document,
		audit,
		ready: false,
	});
	return latestVersion(jobId);
}

export async function updateVersionBullet(input: {
	versionId: string;
	bulletId: string;
	text: string;
	talkingPoint?: string;
}) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, input.versionId),
	});
	if (!row) throw new Error("Draft not found.");
	const job = await getJob(row.jobId);
	const bank = await loadBank();
	if (!bank) throw new Error("Save contact details first.");

	const evidenceById = new Map(
		bank.roles.flatMap((role) =>
			role.evidence.map((item) => [item.id, item] as const),
		),
	);

	const stored = coerceResumeDocument(row.document);
	const document: ResumeDocument = {
		...stored,
		experience: stored.experience.map((role) => ({
			...role,
			bullets: role.bullets.map((bullet) => {
				if (bullet.id !== input.bulletId) return bullet;
				const evidence = evidenceById.get(bullet.evidenceIds[0] ?? "");
				if (!evidence) {
					throw new Error("This line has no attested evidence.");
				}
				const problem = rewriteError(input.text, evidence, job.rawJd);
				if (problem) throw new Error(problem);
				return {
					...bullet,
					text: input.text.trim(),
					talkingPoint: input.talkingPoint?.trim() || bullet.talkingPoint,
				};
			}),
		})),
	};

	const { audit } = await auditDocument({
		document,
		jd: job.rawJd,
		jobProfile: job.jobProfile,
		gapsReviewed: row.audit?.gapsReviewed ?? false,
	});
	await db
		.update(documentVersions)
		.set({ document, audit, ready: false })
		.where(eq(documentVersions.id, row.id));
	return latestVersion(row.jobId);
}

export async function acknowledgeGaps(versionId: string) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, versionId),
	});
	if (!row) throw new Error("Draft not found.");
	const job = await getJob(row.jobId);
	const document = coerceResumeDocument(row.document);
	const { audit } = await auditDocument({
		document,
		jd: job.rawJd,
		jobProfile: job.jobProfile,
		gapsReviewed: true,
	});
	await db
		.update(documentVersions)
		.set({ audit, ready: false })
		.where(eq(documentVersions.id, row.id));
	return latestVersion(row.jobId);
}

export async function markVersionReady(versionId: string, ready: boolean) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, versionId),
	});
	if (!row) throw new Error("Draft not found.");
	const job = await getJob(row.jobId);
	const document = coerceResumeDocument(row.document);
	const { audit, checklist } = await auditDocument({
		document,
		jd: job.rawJd,
		jobProfile: job.jobProfile,
		gapsReviewed: row.audit?.gapsReviewed ?? false,
	});
	if (ready && !checklist.canExport) {
		throw new Error(
			"Checklist is not clear: fix parse failures and blocking slop, and review remaining required gaps.",
		);
	}
	await db
		.update(documentVersions)
		.set({ audit, ready })
		.where(eq(documentVersions.id, versionId));
	return latestVersion(row.jobId);
}

export async function requireOwnedVersion(versionId: string) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, versionId),
	});
	if (!row) throw new Error("Draft not found.");
	await getJob(row.jobId);
	return row;
}
