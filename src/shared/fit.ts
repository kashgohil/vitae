import type {
	JobFit,
	JobProfile,
	ResumeDocument,
	SkillFitStatus,
} from "./index";
import { skillMentioned, skillsMatch } from "./skills";

function skillStatus(
	doc: ResumeDocument,
	skill: string,
	pairs: { full: string; short: string }[],
): SkillFitStatus {
	const inList = doc.skills.some((item) => skillsMatch(item, skill, pairs));
	const current = doc.experience.some(
		(role) =>
			role.endDate === null &&
			(role.skillsUsed.some((item) => skillsMatch(item, skill, pairs)) ||
				role.bullets.some((bullet) =>
					skillMentioned(bullet.text, skill, pairs),
				)),
	);
	const inRole = doc.experience.some(
		(role) =>
			role.skillsUsed.some((item) => skillsMatch(item, skill, pairs)) ||
			role.bullets.some((bullet) => skillMentioned(bullet.text, skill, pairs)),
	);
	if (current) return "present-with-recency";
	if (inRole || inList) return "present";
	return "missing";
}

function titleFamily(doc: ResumeDocument, job: JobProfile) {
	const targets = [job.title, ...job.titleVariants].flatMap((title) =>
		title
			.toLowerCase()
			.split(/[^a-z0-9+#]+/)
			.filter(
				(token) => token.length > 2 && !["the", "and", "for"].includes(token),
			),
	);
	const ours = [doc.headline, ...doc.experience.map((role) => role.title)]
		.join(" ")
		.toLowerCase();
	if (targets.length === 0) return true;
	const hits = targets.filter((token) => ours.includes(token)).length;
	return hits / targets.length >= 0.4;
}

function seniorityAligned(doc: ResumeDocument, job: JobProfile) {
	const wanted = (job.seniority ?? "").toLowerCase();
	if (!wanted) return true;
	const text = [doc.headline, ...doc.experience.map((role) => role.title)]
		.join(" ")
		.toLowerCase();
	if (/intern|junior|associate/.test(wanted)) {
		return /intern|junior|associate|engineer|analyst/.test(text);
	}
	if (/staff|principal|director|vp/.test(wanted)) {
		return /staff|principal|director|head|vp|lead/.test(text);
	}
	if (/senior|lead/.test(wanted)) {
		return /senior|lead|staff|principal|head/.test(text);
	}
	return true;
}

const MANAGEMENT =
	/\b(led|managed|directed|oversaw)\b|\bteam of \d+|\b\d+[-\s]person\b/i;

export function scoreJobFit(doc: ResumeDocument, job: JobProfile): JobFit {
	const pairs = job.acronymPairs;
	return {
		requiredSkills: job.requiredSkills.map((skill) => ({
			skill,
			status: skillStatus(doc, skill, pairs),
		})),
		preferredSkills: job.preferredSkills.map((skill) => ({
			skill,
			status: skillStatus(doc, skill, pairs),
		})),
		titleFamily: titleFamily(doc, job),
		seniorityAligned: seniorityAligned(doc, job),
		certifications: job.hardFilters.certifications.map((name) => ({
			name,
			present: doc.certifications.some((item) =>
				skillsMatch(item.name, name, pairs),
			),
		})),
		educationMeetsFilter: job.hardFilters.degree
			? doc.education.some((item) =>
					skillMentioned(
						[item.degree, item.field, item.institution]
							.filter(Boolean)
							.join(" "),
						job.hardFilters.degree ?? "",
					),
				)
			: null,
		managementSignals: doc.experience.flatMap((role) =>
			role.bullets
				.filter((bullet) => MANAGEMENT.test(bullet.text))
				.map((bullet) => bullet.text),
		),
	};
}

export function requiredFitGaps(fit: JobFit) {
	return [
		...fit.requiredSkills
			.filter((item) => item.status === "missing")
			.map((item) => item.skill),
		...fit.certifications
			.filter((item) => !item.present)
			.map((item) => item.name),
	];
}

export function buildChecklist(input: {
	parseOk: boolean;
	slopBlocking: boolean;
	requiredGaps: string[];
	gapsReviewed: boolean;
	talkingPointsComplete: boolean;
}) {
	const canExport =
		input.parseOk &&
		!input.slopBlocking &&
		(input.requiredGaps.length === 0 || input.gapsReviewed);
	return {
		parseOk: input.parseOk,
		slopClear: !input.slopBlocking,
		requiredGaps: input.requiredGaps,
		gapsReviewed: input.gapsReviewed,
		talkingPointsComplete: input.talkingPointsComplete,
		canExport,
	};
}

export function slopBlocksExport(kinds: string[]) {
	return kinds.some((kind) =>
		["jd-mirror", "verb-stack", "hallucinated-artifact"].includes(kind),
	);
}
