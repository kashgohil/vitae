import type { Bank } from "./compile";
import type { JobProfile, StrategyBrief } from "./schema/job";
import { skillKeys, skillsMatch } from "./skills";

function bankTerms(
	bank: Bank,
	pairs: { full: string; short: string }[],
): Map<string, string> {
	const terms = new Map<string, string>();
	const add = (value: string) => {
		for (const key of skillKeys(value, pairs)) {
			terms.set(key, value);
		}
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

function matches(
	terms: Map<string, string>,
	needle: string,
	pairs: { full: string; short: string }[],
) {
	return skillKeys(needle, pairs).some((key) => terms.has(key));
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
	let score = 0;
	for (const skill of job.requiredSkills) {
		if (
			evidence.skills.some((item) =>
				skillsMatch(item, skill, job.acronymPairs),
			) ||
			evidence.method.some((item) => skillsMatch(item, skill, job.acronymPairs))
		) {
			score += 3;
		}
	}
	for (const skill of job.preferredSkills) {
		if (
			evidence.skills.some((item) =>
				skillsMatch(item, skill, job.acronymPairs),
			) ||
			evidence.method.some((item) => skillsMatch(item, skill, job.acronymPairs))
		) {
			score += 1;
		}
	}
	if (evidence.result) score += 1;
	const recency = role.startDate.localeCompare("2000-01");
	score += recency / 100;
	return score;
}

export function draftBrief(bank: Bank, job: JobProfile): StrategyBrief {
	const pairs = job.acronymPairs;
	const terms = bankTerms(bank, pairs);
	const wanted = [
		...job.requiredSkills.map((skill) => ({ skill, required: true })),
		...job.preferredSkills.map((skill) => ({ skill, required: false })),
		...job.hardFilters.certifications.map((skill) => ({
			skill,
			required: true,
		})),
	];

	const gaps = wanted.filter((item) => !matches(terms, item.skill, pairs));
	const held = wanted.filter((item) => matches(terms, item.skill, pairs));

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

	const jdTerms = [
		...job.requiredSkills,
		...job.preferredSkills,
		...job.domainVocabulary,
		...job.exactPhrases,
	];
	const omit = [...new Set(terms.values())].filter((term) => {
		return !jdTerms.some((item) => skillsMatch(term, item, pairs));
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
