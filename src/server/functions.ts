import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	companyRegisterSchema,
	evidenceResultSchema,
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
import { getSession } from "./session";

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
