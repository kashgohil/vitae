import { desc, eq } from "drizzle-orm";
import type { ResumeDocument, ResumeTemplate, SlopReport } from "#/shared";
import { type Bank, compileForBrief } from "#/shared/compile";
import { lintDocument, rewriteError } from "#/shared/lint";

import { loadBank } from "./bank";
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
	slop: SlopReport;
};

function toRecord(
	row: typeof documentVersions.$inferSelect,
	jd: string,
): VersionRecord {
	return {
		id: row.id,
		jobId: row.jobId,
		document: row.document,
		ready: row.ready,
		createdAt: row.createdAt.toISOString(),
		slop: lintDocument(row.document, jd),
	};
}

export async function latestVersion(jobId: string) {
	const job = await getJob(jobId);
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.jobId, jobId),
		orderBy: [desc(documentVersions.createdAt)],
	});
	return row ? toRecord(row, job.rawJd) : null;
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
	template: ResumeTemplate,
	rewrite: boolean,
) {
	const job = await getJob(jobId);
	if (!job.brief?.approvedAt) {
		throw new Error("Approve the strategy brief before compiling a draft.");
	}
	if (!job.jobProfile) throw new Error("Job has no analysis.");
	const bank = await loadBank();
	if (!bank) throw new Error("Save contact details first.");

	let document = compileForBrief(bank, job.brief.content, template);
	if (rewrite) {
		document = await applyWriter(bank, document, job.rawJd);
	}

	const id = newId();
	await db.insert(documentVersions).values({
		id,
		jobId,
		document,
		ready: false,
	});
	return toRecord(
		{
			id,
			jobId,
			document,
			audit: null,
			ready: false,
			createdAt: new Date(),
		},
		job.rawJd,
	);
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

	const document: ResumeDocument = {
		...row.document,
		experience: row.document.experience.map((role) => ({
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

	await db
		.update(documentVersions)
		.set({ document, ready: false })
		.where(eq(documentVersions.id, row.id));
	return toRecord({ ...row, document, ready: false }, job.rawJd);
}

export async function markVersionReady(versionId: string, ready: boolean) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, versionId),
	});
	if (!row) throw new Error("Draft not found.");
	await getJob(row.jobId);
	await db
		.update(documentVersions)
		.set({ ready })
		.where(eq(documentVersions.id, versionId));
	const job = await getJob(row.jobId);
	return toRecord({ ...row, ready }, job.rawJd);
}

export async function requireOwnedVersion(versionId: string) {
	const row = await db.query.documentVersions.findFirst({
		where: eq(documentVersions.id, versionId),
	});
	if (!row) throw new Error("Draft not found.");
	await getJob(row.jobId);
	return row;
}
