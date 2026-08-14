import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	companyRegisterSchema,
	evidenceResultSchema,
	importProposalSchema,
	profileLinkSchema,
	resumeTemplateSchema,
	skillGroupSchema,
	yearMonthSchema,
} from "#/shared";
import { compileDocument } from "#/shared/compile";
import { commaList, optionalText, optionalYearMonth } from "#/shared/form";

import {
	addCertification,
	addEducation,
	addEvidence,
	addRole,
	addSkill,
	deleteCertification,
	deleteEducation,
	deleteEvidence,
	deleteRole,
	deleteSkill,
	loadBank,
	saveContact,
	updateEvidence,
	updateRole,
} from "./bank";
import { renderDocx } from "./export/docx";
import { parsePdf } from "./export/parse";
import { renderPdf } from "./export/pdf";
import { applyImport, proposeResume } from "./import-resume";
import {
	approveBrief,
	createAnalyzedJob,
	deleteJob,
	getJob,
	listJobs,
	refreshBrief,
	saveBrief,
} from "./jobs";
import { getSession } from "./session";
import {
	acknowledgeGaps,
	compileVersion,
	latestVersion,
	markVersionReady,
	requireOwnedVersion,
	updateVersionBullet,
} from "./versions";

function slugName(name: string) {
	return (
		name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "resume"
	);
}

export const getSessionFn = createServerFn({ method: "GET" }).handler(
	async () => {
		const session = await getSession();
		if (!session?.user) return null;
		return {
			user: {
				id: session.user.id,
				name: session.user.name,
				email: session.user.email,
			},
		};
	},
);

export const getBankFn = createServerFn({ method: "GET" }).handler(async () => {
	const bank = await loadBank();
	if (!bank) return { bank: null, document: null };
	return {
		bank,
		document: compileDocument(bank, "serif"),
	};
});

export const saveContactFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			fullName: z.string().min(1),
			headline: optionalText,
			email: z.string().email(),
			phone: optionalText,
			city: optionalText,
			region: optionalText,
			country: optionalText,
			links: z.array(profileLinkSchema),
		}),
	)
	.handler(async ({ data }) => {
		await saveContact(data);
		return { ok: true as const };
	});

export const addRoleFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			employer: z.string().min(1),
			title: z.string().min(1),
			location: optionalText,
			startDate: yearMonthSchema,
			endDate: optionalYearMonth,
			register: companyRegisterSchema,
		}),
	)
	.handler(async ({ data }) => {
		await addRole({ ...data, endDate: data.endDate ?? null });
		return { ok: true as const };
	});

export const updateRoleFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			id: z.string().min(1),
			employer: z.string().min(1),
			title: z.string().min(1),
			location: optionalText,
			startDate: yearMonthSchema,
			endDate: optionalYearMonth,
			register: companyRegisterSchema,
		}),
	)
	.handler(async ({ data }) => {
		await updateRole({ ...data, endDate: data.endDate ?? null });
		return { ok: true as const };
	});

export const deleteRoleFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteRole(data.id);
		return { ok: true as const };
	});

const evidenceInput = z.object({
	action: z.string().min(1),
	object: z.string().min(1),
	method: commaList,
	constraint: optionalText,
	metric: optionalText,
	baseline: optionalText,
	unit: optionalText,
	direction: z.enum(["up", "down"]).optional(),
	skills: commaList,
	voiceNote: optionalText,
	confirmed: z.boolean(),
});

function toResult(data: z.infer<typeof evidenceInput>) {
	if (!data.metric) return undefined;
	return evidenceResultSchema.parse({
		metric: data.metric,
		baseline: data.baseline,
		unit: data.unit,
		direction: data.direction,
		source: "user" as const,
	});
}

export const addEvidenceFn = createServerFn({ method: "POST" })
	.validator(evidenceInput.extend({ roleId: z.string().min(1) }))
	.handler(async ({ data }) => {
		await addEvidence({
			roleId: data.roleId,
			action: data.action,
			object: data.object,
			method: data.method,
			constraint: data.constraint,
			result: toResult(data),
			skills: data.skills,
			voiceNote: data.voiceNote,
			confirmed: data.confirmed,
		});
		return { ok: true as const };
	});

export const updateEvidenceFn = createServerFn({ method: "POST" })
	.validator(evidenceInput.extend({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await updateEvidence({
			id: data.id,
			action: data.action,
			object: data.object,
			method: data.method,
			constraint: data.constraint,
			result: toResult(data),
			skills: data.skills,
			voiceNote: data.voiceNote,
			confirmed: data.confirmed,
		});
		return { ok: true as const };
	});

export const deleteEvidenceFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteEvidence(data.id);
		return { ok: true as const };
	});

export const addEducationFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			institution: z.string().min(1),
			degree: optionalText,
			field: optionalText,
			startDate: optionalYearMonth,
			endDate: optionalYearMonth,
		}),
	)
	.handler(async ({ data }) => {
		await addEducation(data);
		return { ok: true as const };
	});

export const deleteEducationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteEducation(data.id);
		return { ok: true as const };
	});

export const addCertificationFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			name: z.string().min(1),
			issuer: optionalText,
			date: optionalYearMonth,
			url: z.union([z.string().url(), z.literal("")]).transform((value) => {
				return value === "" ? undefined : value;
			}),
		}),
	)
	.handler(async ({ data }) => {
		await addCertification(data);
		return { ok: true as const };
	});

export const deleteCertificationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteCertification(data.id);
		return { ok: true as const };
	});

export const addSkillFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			name: z.string().min(1),
			group: skillGroupSchema,
		}),
	)
	.handler(async ({ data }) => {
		await addSkill(data);
		return { ok: true as const };
	});

export const deleteSkillFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteSkill(data.id);
		return { ok: true as const };
	});

export const exportResumeFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			format: z.enum(["pdf", "docx"]),
			template: resumeTemplateSchema,
		}),
	)
	.handler(async ({ data }) => {
		const bank = await loadBank();
		if (!bank) throw new Error("Save contact details first.");
		const document = compileDocument(bank, data.template);
		const bytes =
			data.format === "pdf"
				? await renderPdf(document)
				: await renderDocx(document);
		const copy = Uint8Array.from(bytes);
		const filename = `${slugName(bank.profile.fullName)}-resume.${data.format}`;
		return {
			filename,
			mime:
				data.format === "pdf"
					? "application/pdf"
					: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			base64: Buffer.from(copy).toString("base64"),
		};
	});

export const parseExportFn = createServerFn({ method: "POST" })
	.validator(z.object({ template: resumeTemplateSchema }))
	.handler(async ({ data }) => {
		const bank = await loadBank();
		if (!bank) throw new Error("Save contact details first.");
		const document = compileDocument(bank, data.template);
		const bytes = await renderPdf(document);
		return parsePdf(bytes);
	});

export const listJobsFn = createServerFn({ method: "GET" }).handler(
	async () => {
		return listJobs();
	},
);

export const getJobFn = createServerFn({ method: "GET" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		return getJob(data.id);
	});

export const createJobFn = createServerFn({ method: "POST" })
	.validator(z.object({ rawJd: z.string().min(40) }))
	.handler(async ({ data }) => {
		return createAnalyzedJob(data.rawJd);
	});

export const refreshBriefFn = createServerFn({ method: "POST" })
	.validator(z.object({ jobId: z.string().min(1) }))
	.handler(async ({ data }) => {
		return refreshBrief(data.jobId);
	});

export const saveBriefFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			jobId: z.string().min(1),
			positioning: z.string().min(1),
			pageCount: z.union([z.literal(1), z.literal(2)]),
		}),
	)
	.handler(async ({ data }) => {
		return saveBrief(data.jobId, {
			positioning: data.positioning,
			pageCount: data.pageCount,
		});
	});

export const approveBriefFn = createServerFn({ method: "POST" })
	.validator(z.object({ jobId: z.string().min(1) }))
	.handler(async ({ data }) => {
		return approveBrief(data.jobId);
	});

export const deleteJobFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteJob(data.id);
		return { ok: true as const };
	});

export const getDraftFn = createServerFn({ method: "GET" })
	.validator(z.object({ jobId: z.string().min(1) }))
	.handler(async ({ data }) => {
		return latestVersion(data.jobId);
	});

export const compileDraftFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			jobId: z.string().min(1),
			template: resumeTemplateSchema,
			rewrite: z.boolean(),
		}),
	)
	.handler(async ({ data }) => {
		return compileVersion(data.jobId, data.template, data.rewrite);
	});

export const updateDraftBulletFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			versionId: z.string().min(1),
			bulletId: z.string().min(1),
			text: z.string().min(1),
			talkingPoint: optionalText,
		}),
	)
	.handler(async ({ data }) => {
		return updateVersionBullet(data);
	});

export const markDraftReadyFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			versionId: z.string().min(1),
			ready: z.boolean(),
		}),
	)
	.handler(async ({ data }) => {
		return markVersionReady(data.versionId, data.ready);
	});

export const exportDraftFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			versionId: z.string().min(1),
			format: z.enum(["pdf", "docx"]),
		}),
	)
	.handler(async ({ data }) => {
		const row = await requireOwnedVersion(data.versionId);
		if (!row.ready) {
			throw new Error("Mark the draft ready before exporting.");
		}
		const bytes =
			data.format === "pdf"
				? await renderPdf(row.document)
				: await renderDocx(row.document);
		const copy = Uint8Array.from(bytes);
		const name = slugName(row.document.contact.fullName);
		return {
			filename: `${name}-tailored.${data.format}`,
			mime:
				data.format === "pdf"
					? "application/pdf"
					: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			base64: Buffer.from(copy).toString("base64"),
		};
	});

export const acknowledgeGapsFn = createServerFn({ method: "POST" })
	.validator(z.object({ versionId: z.string().min(1) }))
	.handler(async ({ data }) => {
		return acknowledgeGaps(data.versionId);
	});

export const proposeImportFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			text: optionalText,
			filename: optionalText,
			base64: optionalText,
		}),
	)
	.handler(async ({ data }) => {
		return proposeResume(data);
	});

export const applyImportFn = createServerFn({ method: "POST" })
	.validator(z.object({ proposal: importProposalSchema }))
	.handler(async ({ data }) => {
		return applyImport(data.proposal);
	});
