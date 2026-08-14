import { type JobProfile, jobProfileSchema } from "#/shared";

import { completeJson, openRouterConfigured } from "./openrouter";

const jobProfileJsonSchema = {
	type: "object",
	additionalProperties: false,
	required: [
		"title",
		"company",
		"requiredSkills",
		"preferredSkills",
		"impliedSkills",
		"exactPhrases",
		"acronymPairs",
		"titleVariants",
		"seniority",
		"hardFilters",
		"domainVocabulary",
		"ignoredSoftSkills",
	],
	properties: {
		title: { type: "string" },
		company: { type: "string" },
		requiredSkills: { type: "array", items: { type: "string" } },
		preferredSkills: { type: "array", items: { type: "string" } },
		impliedSkills: { type: "array", items: { type: "string" } },
		exactPhrases: { type: "array", items: { type: "string" } },
		acronymPairs: {
			type: "array",
			items: {
				type: "object",
				additionalProperties: false,
				required: ["full", "short"],
				properties: {
					full: { type: "string" },
					short: { type: "string" },
				},
			},
		},
		titleVariants: { type: "array", items: { type: "string" } },
		seniority: { type: "string" },
		hardFilters: {
			type: "object",
			additionalProperties: false,
			required: ["years", "degree", "location", "certifications"],
			properties: {
				years: { type: ["number", "null"] },
				degree: { type: ["string", "null"] },
				location: { type: ["string", "null"] },
				certifications: { type: "array", items: { type: "string" } },
			},
		},
		domainVocabulary: { type: "array", items: { type: "string" } },
		ignoredSoftSkills: { type: "array", items: { type: "string" } },
	},
} as const;

function cleanList(items: string[] | undefined) {
	return [...new Set((items ?? []).map((item) => item.trim()).filter(Boolean))];
}

function coerceProfile(value: unknown): JobProfile {
	const raw = value as Record<string, unknown>;
	const filters = (raw.hardFilters ?? {}) as Record<string, unknown>;
	return jobProfileSchema.parse({
		title: String(raw.title ?? "").trim() || "Untitled role",
		company: raw.company ? String(raw.company) : undefined,
		requiredSkills: cleanList(raw.requiredSkills as string[]),
		preferredSkills: cleanList(raw.preferredSkills as string[]),
		impliedSkills: cleanList(raw.impliedSkills as string[]),
		exactPhrases: cleanList(raw.exactPhrases as string[]),
		acronymPairs: Array.isArray(raw.acronymPairs) ? raw.acronymPairs : [],
		titleVariants: cleanList(raw.titleVariants as string[]),
		seniority: raw.seniority ? String(raw.seniority) : undefined,
		hardFilters: {
			years: typeof filters.years === "number" ? filters.years : undefined,
			degree: filters.degree ? String(filters.degree) : undefined,
			location: filters.location ? String(filters.location) : undefined,
			certifications: cleanList(filters.certifications as string[]),
		},
		domainVocabulary: cleanList(raw.domainVocabulary as string[]),
		ignoredSoftSkills: cleanList(raw.ignoredSoftSkills as string[]),
	});
}

const STOP = new Set([
	"the",
	"and",
	"for",
	"with",
	"you",
	"our",
	"will",
	"this",
	"that",
	"from",
	"your",
	"are",
	"job",
	"role",
	"team",
	"work",
	"plus",
]);

export function analyzeJobHeuristic(rawJd: string): JobProfile {
	const lines = rawJd
		.split(/\n+/)
		.map((line) => line.trim())
		.filter(Boolean);
	const title =
		lines
			.find((line) => /title|position|role/i.test(line))
			?.replace(/^(job\s*)?(title|position|role)\s*[:-]\s*/i, "") ??
		lines[0] ??
		"Untitled role";

	const companyLine = lines.find((line) => /^company\s*[:-]/i.test(line));
	const company = companyLine?.replace(/^company\s*[:-]\s*/i, "").trim();

	const yearsMatch = rawJd.match(/(\d+)\s*\+?\s*years/i);
	const degreeMatch = rawJd.match(
		/\b(ph\.?d|master'?s|bachelor'?s|b\.?s\.?|m\.?s\.?)\b/i,
	);

	const requiredBlock =
		rawJd.split(/preferred|nice to have|bonus/i)[0] ?? rawJd;
	const preferredBlock = rawJd.match(
		/(preferred|nice to have|bonus)[\s\S]*/i,
	)?.[0];

	const pullSkills = (block: string) =>
		[
			...block.matchAll(
				/\b[A-Z][A-Za-z0-9+#.]{1,}(?:\s+[A-Z][A-Za-z0-9+#.]{1,}){0,3}\b/g,
			),
		]
			.map((match) => match[0].trim())
			.filter(
				(term) =>
					!STOP.has(term.toLowerCase()) &&
					term.length > 1 &&
					!term.includes("\n") &&
					term.split(/\s+/).length <= 3 &&
					!/^(required|preferred|company|responsibilities|qualifications)$/i.test(
						term,
					),
			);

	const acronymPairs = [
		...rawJd.matchAll(/([A-Za-z][A-Za-z0-9 /&-]{2,60})\s*\(([A-Z]{2,8})\)/g),
	]
		.map((match) => ({
			full: (match[1] ?? "").trim(),
			short: match[2] ?? "",
		}))
		.filter((pair) => pair.full && pair.short);

	return coerceProfile({
		title: title.slice(0, 120),
		company,
		requiredSkills: pullSkills(requiredBlock).slice(0, 20),
		preferredSkills: preferredBlock
			? pullSkills(preferredBlock).slice(0, 12)
			: [],
		impliedSkills: [],
		exactPhrases: pullSkills(requiredBlock).slice(0, 8),
		acronymPairs,
		titleVariants: [title.slice(0, 120)],
		seniority: /\bsenior|staff|principal|lead\b/i.test(rawJd)
			? "senior"
			: /\bjunior|associate|intern\b/i.test(rawJd)
				? "junior"
				: "mid",
		hardFilters: {
			years: yearsMatch ? Number(yearsMatch[1]) : null,
			degree: degreeMatch?.[0] ?? null,
			location: null,
			certifications: [],
		},
		domainVocabulary: pullSkills(rawJd).slice(0, 30),
		ignoredSoftSkills: [
			"communication",
			"team player",
			"self-starter",
			"detail-oriented",
		].filter((skill) => rawJd.toLowerCase().includes(skill)),
	});
}

export async function analyzeJob(rawJd: string): Promise<{
	profile: JobProfile;
	source: "openrouter" | "heuristic";
}> {
	if (!openRouterConfigured()) {
		return { profile: analyzeJobHeuristic(rawJd), source: "heuristic" };
	}

	try {
		const profile = await completeJson({
			system:
				"Extract a structured job profile from a job description. Use exact phrases from the posting for skills and tools. Put fluff like communication or team player in ignoredSoftSkills. Do not invent requirements that are not in the text. Empty string if a field is unknown.",
			user: rawJd.slice(0, 12_000),
			schemaName: "job_profile",
			schema: jobProfileJsonSchema,
			parse: coerceProfile,
		});
		return { profile, source: "openrouter" };
	} catch {
		return { profile: analyzeJobHeuristic(rawJd), source: "heuristic" };
	}
}
