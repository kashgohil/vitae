import type { Bank } from "./compile";
import type { JobProfile, StrategyBrief } from "./schema/job";

function normalize(value: string) {
	return value.toLowerCase().replace(/[^a-z0-9+#.]/g, "");
}

function bankTerms(bank: Bank): Map<string, string> {
	const terms = new Map<string, string>();
	const add = (value: string) => {
		const key = normalize(value);
		if (key) terms.set(key, value);
	};
	for (const skill of bank.skills) add(skill.name);
	for (const cert of bank.certifications) add(cert.name);
	for (const role of bank.roles) {
		add(role.title);
		for (const item of role.evidence) {
			if (!item.confirmed) continue;
			for (const skill of item.skills) add(skill);
			for (const method of item.method) add(method);
		}
	}
	return terms;
}

function matches(terms: Map<string, string>, needle: string) {
	const key = normalize(needle);
	if (!key) return false;
	if (terms.has(key)) return true;
	for (const existing of terms.keys()) {
		if (
			existing.includes(key) ||
			(key.includes(existing) && existing.length > 2)
		) {
			return true;
		}
	}
	return false;
}

function yearsOfExperience(bank: Bank) {
	const starts = bank.roles
		.map((role) => role.startDate)
		.filter(Boolean)
		.sort();
	const first = starts[0];
	if (!first) return 0;
	const [year, month] = first.split("-").map(Number);
	if (!year || !month) return 0;
	const now = new Date();
	return (
		Math.max(
			0,
			(now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month),
		) / 12
	);
}

function scoreEvidence(
	bank: Bank,
	job: JobProfile,
	roleId: string,
	evidenceId: string,
) {
	const role = bank.roles.find((item) => item.id === roleId);
	const evidence = role?.evidence.find((item) => item.id === evidenceId);
	if (!role || !evidence || !evidence.confirmed) return 0;
	const haystack = [
		...evidence.skills,
		...evidence.method,
		evidence.action,
		evidence.object,
	]
		.join(" ")
		.toLowerCase();
	let score = 0;
	for (const skill of job.requiredSkills) {
		if (haystack.includes(skill.toLowerCase())) score += 3;
	}
	for (const skill of job.preferredSkills) {
		if (haystack.includes(skill.toLowerCase())) score += 1;
	}
	if (evidence.result) score += 1;
	const recency = role.startDate.localeCompare("2000-01");
	score += recency / 100;
	return score;
}

export function draftBrief(bank: Bank, job: JobProfile): StrategyBrief {
	const terms = bankTerms(bank);
	const wanted = [
		...job.requiredSkills.map((skill) => ({ skill, required: true })),
		...job.preferredSkills.map((skill) => ({ skill, required: false })),
		...job.hardFilters.certifications.map((skill) => ({
			skill,
			required: true,
		})),
	];

	const gaps = wanted.filter((item) => !matches(terms, item.skill));
	const held = wanted.filter((item) => matches(terms, item.skill));

	const scored = bank.roles.flatMap((role) =>
		role.evidence
			.filter((item) => item.confirmed)
			.map((item) => ({
				id: item.id,
				score: scoreEvidence(bank, job, role.id, item.id),
			})),
	);
	scored.sort((a, b) => b.score - a.score);
	const leadEvidenceIds = scored
		.filter((item) => item.score > 0)
		.slice(0, 5)
		.map((item) => item.id);
	if (leadEvidenceIds.length === 0) {
		leadEvidenceIds.push(
			...scored.slice(0, Math.min(3, scored.length)).map((item) => item.id),
		);
	}

	const keywordPlan = held.slice(0, 8).map((item, index) => ({
		term: item.skill,
		slot:
			index === 0
				? ("headline" as const)
				: index < 4
					? ("first-bullet" as const)
					: ("skills" as const),
	}));

	const jdVocab = new Set(
		[
			...job.requiredSkills,
			...job.preferredSkills,
			...job.domainVocabulary,
			...job.exactPhrases,
		].map(normalize),
	);
	const omit = [...terms.values()].filter((term) => {
		const key = normalize(term);
		return (
			key.length > 2 &&
			![...jdVocab].some((item) => item.includes(key) || key.includes(item))
		);
	});

	const years = yearsOfExperience(bank);
	const pageCount = years >= 10 ? 2 : 1;

	const currentTitle =
		bank.profile.headline ||
		[...bank.roles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
			?.title ||
		"this candidate";

	return {
		positioning: `${currentTitle} for ${job.title}${job.company ? ` at ${job.company}` : ""}. Lead with attested work, not the posting's language.`,
		leadEvidenceIds: leadEvidenceIds.slice(0, 5),
		titleStrategy: {
			targetTitle: job.title,
			placement: "headline",
		},
		keywordPlan,
		gaps,
		omit: omit.slice(0, 12),
		pageCount,
	};
}

export function applyBriefEdits(
	current: StrategyBrief,
	patch: Partial<Pick<StrategyBrief, "positioning" | "omit" | "pageCount">>,
): StrategyBrief {
	return {
		...current,
		positioning: patch.positioning?.trim() || current.positioning,
		omit: patch.omit ?? current.omit,
		pageCount: patch.pageCount ?? current.pageCount,
	};
}
