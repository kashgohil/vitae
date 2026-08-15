import mammoth from "mammoth";
import { extractText } from "unpdf";

import {
	type ImportExtractor,
	type ImportItemDecision,
	type ImportParser,
	type ImportProposal,
	importProposalSchema,
	planImportApply,
	splitImportedBullet,
} from "#/shared";
import { extractNumbers } from "#/shared/lint";

import {
	addCertification,
	addEducation,
	addEvidence,
	addProject,
	addRole,
	addSkill,
	loadBank,
	saveContact,
} from "./bank";
import { completeJson, openRouterConfigured } from "./openrouter";
import { requireUser } from "./session";

const MONTHS: Record<string, string> = {
	jan: "01",
	feb: "02",
	mar: "03",
	apr: "04",
	may: "05",
	jun: "06",
	jul: "07",
	aug: "08",
	sep: "09",
	oct: "10",
	nov: "11",
	dec: "12",
};

export function toYearMonth(raw?: string | null): string | undefined {
	if (!raw) return undefined;
	const trimmed = raw.trim();
	if (/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) return trimmed;
	const slash = trimmed.match(/^(\d{1,2})\/(\d{4})$/);
	if (slash?.[1] && slash[2]) {
		return `${slash[2]}-${slash[1].padStart(2, "0")}`;
	}
	const named = trimmed.match(
		/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})$/i,
	);
	if (named) {
		const monthKey = named[1]?.slice(0, 3).toLowerCase();
		const month = monthKey ? MONTHS[monthKey] : undefined;
		return month ? `${named[2]}-${month}` : undefined;
	}
	const year = trimmed.match(/^(\d{4})$/);
	if (year) return `${year[1]}-01`;
	return undefined;
}

function section(text: string, heading: string) {
	const start = text.search(new RegExp(`^${heading}\\s*$`, "im"));
	if (start < 0) return "";
	const rest = text.slice(start + heading.length);
	const next = rest.search(
		/^(Experience|Work Experience|Education|Projects|Certifications|Licenses & certifications|Skills|Summary)\s*$/im,
	);
	return (next >= 0 ? rest.slice(0, next) : rest).trim();
}

export function proposeFromText(text: string): ImportProposal {
	const lines = text
		.split(/\n+/)
		.map((line) => line.trim())
		.filter(Boolean);
	const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
	const phone = text.match(/\+?[\d().\-\s]{10,}/)?.[0]?.trim();
	const experience =
		section(text, "Experience") || section(text, "Work Experience");
	const roles: ImportProposal["roles"] = [];
	let current: ImportProposal["roles"][number] | null = null;
	for (const line of experience
		.split(/\n+/)
		.map((item) => item.trim())
		.filter(Boolean)) {
		if (/^[-•*]/.test(line)) {
			current?.bullets.push(line.replace(/^[-•*]\s*/, ""));
			continue;
		}
		const dates = [
			...line.matchAll(
				/((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4}-\d{2}|\d{1,2}\/\d{4}|\d{4})/gi,
			),
		];
		if (dates.length > 0 && current) {
			current.startDate = toYearMonth(dates[0]?.[0]) ?? current.startDate;
			current.endDate = /present/i.test(line)
				? null
				: (toYearMonth(dates[1]?.[0]) ?? current.endDate ?? null);
			continue;
		}
		if (line.includes(",")) {
			if (current) roles.push(current);
			const [title, ...rest] = line.split(",");
			current = {
				title: (title ?? "Role").trim(),
				employer: rest.join(",").trim() || "Unknown",
				startDate: "2020-01",
				endDate: null,
				bullets: [],
			};
		}
	}
	if (current) roles.push(current);

	const skills = section(text, "Skills")
		.split(/[,•|\n]/)
		.map((item) => item.trim())
		.filter((item) => item.length > 1 && item.length < 40);

	return importProposalSchema.parse({
		contact: {
			fullName: lines[0],
			email,
			phone,
		},
		roles,
		education: [],
		projects: [],
		certifications: [],
		skills,
	});
}

const proposalJsonSchema = {
	type: "object",
	additionalProperties: false,
	required: [
		"contact",
		"roles",
		"education",
		"projects",
		"certifications",
		"skills",
	],
	properties: {
		contact: {
			type: "object",
			additionalProperties: false,
			required: ["fullName", "headline", "email", "phone", "city", "region"],
			properties: {
				fullName: { type: "string" },
				headline: { type: "string" },
				email: { type: "string" },
				phone: { type: "string" },
				city: { type: "string" },
				region: { type: "string" },
			},
		},
		roles: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: [
					"employer",
					"title",
					"startDate",
					"endDate",
					"location",
					"bullets",
				],
				properties: {
					employer: { type: "string" },
					title: { type: "string" },
					startDate: { type: "string" },
					endDate: { type: ["string", "null"] },
					location: { type: "string" },
					bullets: { type: "array", items: { type: "string" } },
				},
			},
		},
		education: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: ["institution", "degree", "field", "startDate", "endDate"],
				properties: {
					institution: { type: "string" },
					degree: { type: "string" },
					field: { type: "string" },
					startDate: { type: "string" },
					endDate: { type: "string" },
				},
			},
		},
		projects: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: ["name", "description", "url", "startDate", "endDate"],
				properties: {
					name: { type: "string" },
					description: { type: "string" },
					url: { type: "string" },
					startDate: { type: "string" },
					endDate: { type: "string" },
				},
			},
		},
		certifications: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: ["name", "issuer", "date"],
				properties: {
					name: { type: "string" },
					issuer: { type: "string" },
					date: { type: "string" },
				},
			},
		},
		skills: { type: "array", items: { type: "string" } },
	},
} as const;

function coerceProposal(value: unknown): ImportProposal {
	const raw = value as ImportProposal;
	return importProposalSchema.parse({
		contact: {
			fullName: raw.contact?.fullName || undefined,
			headline: raw.contact?.headline || undefined,
			email: raw.contact?.email || undefined,
			phone: raw.contact?.phone || undefined,
			city: raw.contact?.city || undefined,
			region: raw.contact?.region || undefined,
		},
		roles: (raw.roles ?? [])
			.map((role) => ({
				...role,
				startDate: toYearMonth(role.startDate) ?? "2020-01",
				endDate: role.endDate ? (toYearMonth(role.endDate) ?? null) : null,
			}))
			.filter((role) => role.employer && role.title),
		education: (raw.education ?? [])
			.map((item) => ({
				...item,
				startDate: toYearMonth(item.startDate),
				endDate: toYearMonth(item.endDate),
			}))
			.filter((item) => item.institution),
		projects: (raw.projects ?? [])
			.map((item) => ({
				...item,
				startDate: toYearMonth(item.startDate),
				endDate: toYearMonth(item.endDate),
			}))
			.filter((item) => item.name),
		certifications: (raw.certifications ?? [])
			.map((item) => ({ ...item, date: toYearMonth(item.date) }))
			.filter((item) => item.name),
		skills: (raw.skills ?? []).map((item) => item.trim()).filter(Boolean),
	});
}

export async function extractResumeText(input: {
	text?: string;
	filename?: string;
	base64?: string;
}): Promise<{ text: string; extractor: ImportExtractor }> {
	if (input.text?.trim()) {
		return { text: input.text, extractor: "paste" };
	}
	if (!input.base64 || !input.filename) {
		throw new Error("Paste resume text or upload a PDF/DOCX.");
	}
	const bytes = Uint8Array.from(Buffer.from(input.base64, "base64"));
	const name = input.filename.toLowerCase();
	if (name.endsWith(".pdf")) {
		const { text } = await extractText(bytes, { mergePages: true });
		return {
			text: Array.isArray(text) ? text.join("\n") : text,
			extractor: "unpdf",
		};
	}
	if (name.endsWith(".docx")) {
		const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
		return { text: result.value, extractor: "mammoth" };
	}
	if (name.endsWith(".json")) {
		return {
			text: new TextDecoder().decode(bytes),
			extractor: "json",
		};
	}
	throw new Error("Use PDF, DOCX, JSON Resume, or pasted text.");
}

function tryJson(text: string): unknown | null {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

export function parseJsonResume(raw: unknown): ImportProposal {
	const data = raw as {
		basics?: {
			name?: string;
			label?: string;
			email?: string;
			phone?: string;
			location?: { city?: string; region?: string };
		};
		work?: Array<{
			name?: string;
			position?: string;
			startDate?: string;
			endDate?: string;
			location?: string;
			highlights?: string[];
			summary?: string;
		}>;
		education?: Array<{
			institution?: string;
			studyType?: string;
			area?: string;
			startDate?: string;
			endDate?: string;
		}>;
		certificates?: Array<{
			name?: string;
			issuer?: string;
			date?: string;
		}>;
		projects?: Array<{
			name?: string;
			description?: string;
			url?: string;
			startDate?: string;
			endDate?: string;
		}>;
		skills?: Array<{ name?: string; keywords?: string[] }>;
	};
	const basics = data.basics ?? {};
	const skills = (data.skills ?? []).flatMap((item) => [
		item.name ?? "",
		...(item.keywords ?? []),
	]);
	return coerceProposal({
		contact: {
			fullName: basics.name,
			headline: basics.label,
			email: basics.email,
			phone: basics.phone,
			city: basics.location?.city,
			region: basics.location?.region,
		},
		roles: (data.work ?? []).map((item) => ({
			employer: item.name ?? "Unknown",
			title: item.position ?? "Role",
			startDate: toYearMonth(item.startDate?.slice(0, 7)) ?? "2020-01",
			endDate: item.endDate ? toYearMonth(item.endDate.slice(0, 7)) : null,
			location: item.location,
			bullets: item.highlights?.length
				? item.highlights
				: item.summary
					? [item.summary]
					: [],
		})),
		education: (data.education ?? []).map((item) => ({
			institution: item.institution ?? "",
			degree: item.studyType,
			field: item.area,
			startDate: toYearMonth(item.startDate?.slice(0, 7)),
			endDate: toYearMonth(item.endDate?.slice(0, 7)),
		})),
		projects: (data.projects ?? []).map((item) => ({
			name: item.name ?? "",
			description: item.description,
			url: item.url,
			startDate: toYearMonth(item.startDate?.slice(0, 7)),
			endDate: toYearMonth(item.endDate?.slice(0, 7)),
		})),
		certifications: (data.certificates ?? []).map((item) => ({
			name: item.name ?? "",
			issuer: item.issuer,
			date: toYearMonth(item.date?.slice(0, 7)),
		})),
		skills,
	});
}

export async function proposeResume(input: {
	text?: string;
	filename?: string;
	base64?: string;
}) {
	await requireUser();
	const { text, extractor } = await extractResumeText(input);
	if (!text.trim()) throw new Error("No text extracted from that file.");
	const json = tryJson(text);
	if (json && typeof json === "object" && json !== null) {
		const record = json as Record<string, unknown>;
		if (record.basics || record.work || record.education) {
			return wrapProposal(
				parseJsonResume(json),
				"json-resume",
				extractor,
				input.filename,
				text,
			);
		}
	}
	if (!openRouterConfigured()) {
		return wrapProposal(
			proposeFromText(text),
			"heuristic",
			extractor,
			input.filename,
			text,
		);
	}
	try {
		const proposal = await completeJson({
			system:
				"Extract a resume into structured fields. Dates must be YYYY-MM. Use null endDate for current roles. Do not invent employers, titles, or metrics. Split bullets as written.",
			user: text.slice(0, 14_000),
			schemaName: "resume_import",
			schema: proposalJsonSchema,
			parse: coerceProposal,
		});
		return wrapProposal(
			proposal,
			"openrouter",
			extractor,
			input.filename,
			text,
		);
	} catch {
		return wrapProposal(
			proposeFromText(text),
			"heuristic",
			extractor,
			input.filename,
			text,
		);
	}
}

function wrapProposal(
	proposal: ImportProposal,
	parser: ImportParser,
	extractor: ImportExtractor,
	filename: string | undefined,
	sourceText: string,
) {
	return {
		proposal,
		parser,
		extractor,
		filename,
		sourceText,
		source: parser,
	};
}

export async function applyImport(
	proposal: ImportProposal,
	decisions: Record<string, ImportItemDecision> = {},
) {
	const plan = planImportApply(proposal, decisions);
	if (plan.contact?.fullName && plan.contact.email) {
		const existing = await loadBank();
		await saveContact({
			fullName: plan.contact.fullName,
			headline: plan.contact.headline ?? existing?.profile.headline,
			email: plan.contact.email,
			phone: plan.contact.phone ?? existing?.profile.phone,
			city: plan.contact.city ?? existing?.profile.city,
			region: plan.contact.region ?? existing?.profile.region,
			country: existing?.profile.country,
			links: existing?.profile.links ?? [],
		});
	}
	for (const role of plan.roles) {
		const roleId = await addRole({
			employer: role.employer,
			title: role.title,
			location: role.location,
			startDate: role.startDate,
			endDate: role.endDate ?? null,
			register: "mid",
		});
		for (const bullet of role.bullets) {
			const { action, object } = splitImportedBullet(bullet.text);
			await addEvidence({
				roleId,
				action,
				object,
				method: [],
				skills: [],
				confirmed: bullet.confirmed,
				result: bullet.baseline
					? {
							metric: extractNumbers(bullet.text)[0] ?? bullet.baseline,
							baseline: bullet.baseline,
							source: "user",
						}
					: undefined,
			});
		}
	}
	for (const item of plan.education) {
		await addEducation(item);
	}
	for (const item of plan.projects) {
		await addProject(item);
	}
	for (const item of plan.certifications) {
		await addCertification(item);
	}
	for (const name of plan.skills) {
		// An imported skill has no group of its own until a writer gives it one.
		await addSkill({ name, group: "Skills" });
	}
	return { ok: true as const };
}
