import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	coerceResumeDocument,
	companyRegisterSchema,
	evidenceResultSchema,
	importApplyInputSchema,
	profileLinkSchema,
	resolveDesign,
	resumeDesignSchema,
	skillGroupSchema,
	yearMonthSchema,
} from "#/shared";
import { compileDocument } from "#/shared/compile";
import { commaList, optionalText, optionalYearMonth } from "#/shared/form";

import {
	addCertification,
	addEducation,
	addEvidence,
	addProject,
	addPublication,
	addRole,
	addSkill,
	deleteCertification,
	deleteEducation,
	deleteEvidence,
	deleteProject,
	deletePublication,
	deleteRole,
	deleteSkill,
	loadBank,
	restoreCertification,
	restoreEducation,
	restoreEvidence,
	restoreProject,
	restorePublication,
	restoreRole,
	restoreSkill,
	saveContact,
	saveProfileDesign,
	updateCertification,
	updateEducation,
	updateEvidence,
	updateProject,
	updatePublication,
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
	restoreJob,
	saveBrief,
	saveJobDesign,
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
		document: compileDocument(bank, bank.profile.design),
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
			paperSize: resumeDesignSchema.shape.paperSize.optional(),
		}),
	)
	.handler(async ({ data }) => {
		await saveContact(data);
		return { ok: true as const };
	});

export const saveProfileDesignFn = createServerFn({ method: "POST" })
	.validator(z.object({ design: resumeDesignSchema }))
	.handler(async ({ data }) => {
		await saveProfileDesign(data.design);
		return { ok: true as const };
	});

export const saveJobDesignFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			jobId: z.string().min(1),
			design: resumeDesignSchema,
		}),
	)
	.handler(async ({ data }) => {
		await saveJobDesign(data.jobId, data.design);
		return { ok: true as const };
	});

const draftText = z.string().transform((value) => value.trim());

export const addRoleFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			employer: draftText,
			title: draftText,
			location: optionalText,
			descriptor: optionalText,
			startDate: yearMonthSchema,
			endDate: optionalYearMonth,
			register: companyRegisterSchema,
		}),
	)
	.handler(async ({ data }) => {
		const id = await addRole({ ...data, endDate: data.endDate ?? null });
		return { id };
	});

export const updateRoleFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			id: z.string().min(1),
			employer: draftText,
			title: draftText,
			location: optionalText,
			descriptor: optionalText,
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

export const restoreRoleFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreRole(data.id);
		return { ok: true as const };
	});

const evidenceInput = z.object({
	action: draftText,
	object: draftText,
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
		const id = await addEvidence({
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
		return { id };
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

export const restoreEvidenceFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreEvidence(data.id);
		return { ok: true as const };
	});

const educationInput = z.object({
	institution: draftText,
	degree: optionalText,
	field: optionalText,
	startDate: optionalYearMonth,
	endDate: optionalYearMonth,
});

export const addEducationFn = createServerFn({ method: "POST" })
	.validator(educationInput)
	.handler(async ({ data }) => {
		const id = await addEducation(data);
		return { id };
	});

export const updateEducationFn = createServerFn({ method: "POST" })
	.validator(educationInput.extend({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await updateEducation(data);
		return { ok: true as const };
	});

export const deleteEducationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteEducation(data.id);
		return { ok: true as const };
	});

export const restoreEducationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreEducation(data.id);
		return { ok: true as const };
	});

const projectInput = z.object({
	name: draftText,
	description: optionalText,
	url: z.union([z.string().url(), z.literal("")]).transform((value) => {
		return value === "" ? undefined : value;
	}),
	startDate: optionalYearMonth,
	endDate: optionalYearMonth,
});

export const addProjectFn = createServerFn({ method: "POST" })
	.validator(projectInput)
	.handler(async ({ data }) => {
		const id = await addProject(data);
		return { id };
	});

export const updateProjectFn = createServerFn({ method: "POST" })
	.validator(projectInput.extend({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await updateProject(data);
		return { ok: true as const };
	});

export const deleteProjectFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteProject(data.id);
		return { ok: true as const };
	});

export const restoreProjectFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreProject(data.id);
		return { ok: true as const };
	});

const publicationInput = z.object({
	title: draftText,
	venue: optionalText,
	detail: optionalText,
	url: z.union([z.string().url(), z.literal("")]).transform((value) => {
		return value === "" ? undefined : value;
	}),
	date: optionalYearMonth,
});

export const addPublicationFn = createServerFn({ method: "POST" })
	.validator(publicationInput)
	.handler(async ({ data }) => {
		const id = await addPublication(data);
		return { id };
	});

export const updatePublicationFn = createServerFn({ method: "POST" })
	.validator(publicationInput.extend({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await updatePublication(data);
		return { ok: true as const };
	});

export const deletePublicationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deletePublication(data.id);
		return { ok: true as const };
	});

export const restorePublicationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restorePublication(data.id);
		return { ok: true as const };
	});

const certificationInput = z.object({
	name: draftText,
	issuer: optionalText,
	date: optionalYearMonth,
	url: z.union([z.string().url(), z.literal("")]).transform((value) => {
		return value === "" ? undefined : value;
	}),
});

export const addCertificationFn = createServerFn({ method: "POST" })
	.validator(certificationInput)
	.handler(async ({ data }) => {
		const id = await addCertification(data);
		return { id };
	});

export const updateCertificationFn = createServerFn({ method: "POST" })
	.validator(certificationInput.extend({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await updateCertification(data);
		return { ok: true as const };
	});

export const deleteCertificationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteCertification(data.id);
		return { ok: true as const };
	});

export const restoreCertificationFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreCertification(data.id);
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
		const id = await addSkill(data);
		return { id };
	});

export const deleteSkillFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await deleteSkill(data.id);
		return { ok: true as const };
	});

export const restoreSkillFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreSkill(data.id);
		return { ok: true as const };
	});

export const exportResumeFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			format: z.enum(["pdf", "docx"]),
			design: resumeDesignSchema.optional(),
		}),
	)
	.handler(async ({ data }) => {
		const bank = await loadBank();
		if (!bank) throw new Error("Save contact details first.");
		const document = compileDocument(
			bank,
			resolveDesign(data.design, bank.profile.design),
		);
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
	.validator(
		z.object({
			design: resumeDesignSchema.optional(),
			versionId: z.string().min(1).optional(),
		}),
	)
	.handler(async ({ data }) => {
		if (data.versionId) {
			const row = await requireOwnedVersion(data.versionId);
			const job = await getJob(row.jobId);
			const bank = await loadBank();
			const stored = coerceResumeDocument(row.document);
			const document = {
				...stored,
				design: resolveDesign(
					data.design,
					job.design,
					stored.design,
					bank?.profile.design,
				),
			};
			return parsePdf(await renderPdf(document));
		}
		const bank = await loadBank();
		if (!bank) throw new Error("Save contact details first.");
		const document = compileDocument(
			bank,
			resolveDesign(data.design, bank.profile.design),
		);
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

export const restoreJobFn = createServerFn({ method: "POST" })
	.validator(z.object({ id: z.string().min(1) }))
	.handler(async ({ data }) => {
		await restoreJob(data.id);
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
			design: resumeDesignSchema.optional(),
			rewrite: z.boolean(),
		}),
	)
	.handler(async ({ data }) => {
		return compileVersion(data.jobId, data.design, data.rewrite);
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
			design: resumeDesignSchema.optional(),
		}),
	)
	.handler(async ({ data }) => {
		const row = await requireOwnedVersion(data.versionId);
		if (!row.ready) {
			throw new Error("Mark the draft ready before exporting.");
		}
		const job = await getJob(row.jobId);
		const bank = await loadBank();
		const stored = coerceResumeDocument(row.document);
		const document = {
			...stored,
			design: resolveDesign(
				data.design,
				job.design,
				stored.design,
				bank?.profile.design,
			),
		};
		const bytes =
			data.format === "pdf"
				? await renderPdf(document)
				: await renderDocx(document);
		const copy = Uint8Array.from(bytes);
		const name = slugName(document.contact.fullName);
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
	.validator(importApplyInputSchema)
	.handler(async ({ data }) => {
		return applyImport(data.proposal, data.decisions);
	});
