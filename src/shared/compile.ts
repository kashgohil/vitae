import { MAX_SKILLS_USED_PER_ROLE } from "./constants/slop";
import type {
	ResumeBullet,
	ResumeDocument,
	ResumeTemplate,
} from "./schema/document";
import type { Evidence } from "./schema/evidence";
import type { StrategyBrief } from "./schema/job";
import type { Education, Profile, ProfileSkill, Role } from "./schema/profile";

export type BankRole = Role & { evidence: Evidence[] };

export type Bank = {
	profile: Profile;
	roles: BankRole[];
	education: Education[];
	certifications: Array<{
		id: string;
		profileId: string;
		name: string;
		issuer?: string;
		date?: string;
		url?: string;
	}>;
	skills: ProfileSkill[];
};

function joinAnd(items: string[]): string {
	if (items.length === 1) return items[0] ?? "";
	if (items.length === 2) return `${items[0]} and ${items[1]}`;
	return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

function sentence(text: string) {
	const trimmed = text.trim().replace(/\.+$/, "");
	if (!trimmed) return "";
	return `${trimmed.slice(0, 1).toUpperCase()}${trimmed.slice(1)}.`;
}

function normalize(value: string) {
	return value.toLowerCase().replace(/[^a-z0-9+#.]/g, "");
}

export function compileEvidenceBullet(evidence: Evidence): string {
	const parts: string[] = [
		`${evidence.action.trim()} ${evidence.object.trim()}`,
	];
	if (evidence.method.length > 0) {
		parts.push(`using ${joinAnd(evidence.method)}`);
	}
	if (evidence.constraint) {
		parts.push(`(${evidence.constraint.trim()})`);
	}
	if (evidence.result) {
		const { metric, baseline, unit, direction } = evidence.result;
		const suffix = unit ? `${unit}` : "";
		if (baseline !== undefined) {
			parts.push(
				`${direction === "down" ? "from" : "from"} ${baseline}${suffix} to ${metric}${suffix}`,
			);
		} else {
			parts.push(`${metric}${suffix}`);
		}
	}
	return sentence(parts.join(" "));
}

export function compileEvidenceBulletWithTerms(
	evidence: Evidence,
	extraTerms: string[],
): string {
	let text = compileEvidenceBullet(evidence);
	const allowed = new Set(
		[...evidence.method, ...evidence.skills].map((term) => term.toLowerCase()),
	);
	const lower = text.toLowerCase();
	for (const term of extraTerms) {
		if (
			allowed.has(term.toLowerCase()) &&
			!lower.includes(term.toLowerCase())
		) {
			text = text.replace(/\.$/, ` using ${term}.`);
		}
	}
	return text;
}

function byStartDateDesc(a: { startDate: string }, b: { startDate: string }) {
	return b.startDate.localeCompare(a.startDate);
}

function toRoleBlock(
	role: BankRole,
	confirmed: Evidence[],
	firstBulletTerms: string[] = [],
) {
	const bullets: ResumeBullet[] = confirmed.map((item, index) => ({
		id: item.id,
		text: compileEvidenceBulletWithTerms(
			item,
			index === 0 ? firstBulletTerms : [],
		),
		evidenceIds: [item.id],
		talkingPoint: item.voiceNote,
	}));
	const skillsUsed = [
		...new Set(confirmed.flatMap((item) => item.skills)),
	].slice(0, MAX_SKILLS_USED_PER_ROLE);
	return {
		roleId: role.id,
		employer: role.employer,
		title: role.title,
		location: role.location,
		startDate: role.startDate,
		endDate: role.endDate,
		bullets,
		skillsUsed,
	};
}

function finishDocument(
	bank: Bank,
	experience: ResumeDocument["experience"],
	template: ResumeTemplate,
	opts: { headline: string; summary?: string; skills?: string[] },
): ResumeDocument {
	return {
		template,
		headline: opts.headline,
		summary: opts.summary,
		contact: {
			fullName: bank.profile.fullName,
			headline: bank.profile.headline,
			email: bank.profile.email,
			phone: bank.profile.phone,
			city: bank.profile.city,
			region: bank.profile.region,
			country: bank.profile.country,
			links: bank.profile.links,
		},
		experience,
		education: bank.education.map((item) => ({
			id: item.id,
			institution: item.institution,
			degree: item.degree,
			field: item.field,
			startDate: item.startDate,
			endDate: item.endDate,
		})),
		certifications: bank.certifications.map((item) => ({
			id: item.id,
			name: item.name,
			issuer: item.issuer,
			date: item.date,
			url: item.url,
		})),
		skills: opts.skills ?? [
			...new Set([
				...bank.skills.map((skill) => skill.name),
				...experience.flatMap((role) => role.skillsUsed),
			]),
		],
	};
}

export function compileDocument(
	bank: Bank,
	template: ResumeTemplate,
): ResumeDocument {
	const experience = [...bank.roles].sort(byStartDateDesc).map((role) => {
		const confirmed = role.evidence.filter((item) => item.confirmed);
		return toRoleBlock(role, confirmed);
	});
	return finishDocument(bank, experience, template, {
		headline: bank.profile.headline?.trim() || bank.profile.fullName,
	});
}

export function compileForBrief(
	bank: Bank,
	brief: StrategyBrief,
	template: ResumeTemplate,
): ResumeDocument {
	const lead = new Set(brief.leadEvidenceIds);
	const firstBulletTerms = brief.keywordPlan
		.filter((item) => item.slot === "first-bullet")
		.map((item) => item.term);
	const skillTerms = brief.keywordPlan
		.filter((item) => item.slot === "skills")
		.map((item) => item.term);
	const omit = new Set(brief.omit.map(normalize));

	const ranked = [...bank.roles].sort((left, right) => {
		const leftLead = left.evidence.some((item) => lead.has(item.id));
		const rightLead = right.evidence.some((item) => lead.has(item.id));
		if (leftLead !== rightLead) return leftLead ? -1 : 1;
		return byStartDateDesc(left, right);
	});

	const experience = ranked.map((role, roleIndex) => {
		let confirmed = role.evidence.filter((item) => item.confirmed);
		confirmed.sort((left, right) => {
			const leftLead = lead.has(left.id) ? 0 : 1;
			const rightLead = lead.has(right.id) ? 0 : 1;
			if (leftLead !== rightLead) return leftLead - rightLead;
			return 0;
		});
		if (brief.pageCount === 1 && !confirmed.some((item) => lead.has(item.id))) {
			confirmed = confirmed.slice(0, 2);
		}
		const extras = roleIndex === 0 ? firstBulletTerms : [];
		const block = toRoleBlock(role, confirmed, extras);
		const extraUsed = [
			...block.skillsUsed,
			...skillTerms.filter((term) =>
				confirmed.some((item) =>
					[...item.skills, ...item.method].some(
						(value) => normalize(value) === normalize(term),
					),
				),
			),
		];
		return {
			...block,
			skillsUsed: [...new Set(extraUsed)].slice(0, MAX_SKILLS_USED_PER_ROLE),
		};
	});

	const skills = [
		...new Set([
			...bank.skills.map((skill) => skill.name),
			...experience.flatMap((role) => role.skillsUsed),
			...skillTerms,
		]),
	].filter((skill) => !omit.has(normalize(skill)));

	return finishDocument(bank, experience, template, {
		headline: brief.titleStrategy.targetTitle,
		summary: brief.positioning,
		skills,
	});
}
