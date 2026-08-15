import { BANNED_VERBS } from "./constants/slop";
import { words } from "./lint";
import type {
	ImportDecisionAction,
	ImportItemDecision,
	ImportProposal,
} from "./schema/import";

export const IMPORT_SECTIONS = [
	"contact",
	"experience",
	"projects",
	"education",
	"certifications",
	"skills",
] as const;

export type ImportSection = (typeof IMPORT_SECTIONS)[number];

export type ImportFlagFix = "rewrite" | "baseline";

export type ImportFlag = {
	reason: string;
	fix: ImportFlagFix;
};

export type ImportReviewItem = {
	id: string;
	section: ImportSection;
	kind:
		| "contact"
		| "role"
		| "bullet"
		| "project"
		| "education"
		| "certification"
		| "skill";
	label: string;
	value: string;
	/** Exact source line when it can be found in the extracted text. Never invented. */
	sourceLine?: string;
	roleIndex?: number;
	flag?: ImportFlag;
};

const CONTACT_FIELDS = [
	["fullName", "Name"],
	["headline", "Headline"],
	["email", "Email"],
	["phone", "Phone"],
	["city", "City"],
	["region", "Region"],
] as const;

const ROUND_METRIC = /\b(10|20|25|30|40|50|75|100)%/;

const REWRITE_VERBS: Record<string, string> = {
	spearheaded: "Led",
	leveraged: "Used",
	orchestrated: "Ran",
	championed: "Drove",
	utilized: "Used",
	facilitated: "Ran",
	pioneered: "Started",
	synergized: "Worked with",
};

function significantTokens(text: string) {
	return words(text).filter((token) => token.length > 2);
}

/** Find a source line that actually contains this extracted value. Returns undefined rather than guessing. */
export function findSourceLine(
	sourceText: string,
	query: string,
): string | undefined {
	const needle = query.trim();
	if (!needle || !sourceText.trim()) return undefined;
	const lines = sourceText
		.split(/\n+/)
		.map((line) => line.trim())
		.filter(Boolean);
	const lower = needle.toLowerCase();
	const exact = lines.find((line) => line.toLowerCase().includes(lower));
	if (exact) return exact;
	const tokens = significantTokens(needle);
	if (tokens.length < 2) return undefined;
	let best: { line: string; hits: number } | undefined;
	for (const line of lines) {
		const set = new Set(significantTokens(line));
		const hits = tokens.filter((token) => set.has(token)).length;
		if (hits < 2 || hits / tokens.length < 0.7) continue;
		if (!best || hits > best.hits) best = { line, hits };
	}
	return best?.line;
}

export function flagImportText(text: string): ImportFlag | undefined {
	for (const verb of BANNED_VERBS) {
		if (new RegExp(`\\b${verb}\\b`, "i").test(text)) {
			return {
				reason: `Flagged language: “${verb}”. Vitae suggests rewriting or dropping this line.`,
				fix: "rewrite",
			};
		}
	}
	if (ROUND_METRIC.test(text) && !/\bfrom\b/i.test(text)) {
		return {
			reason:
				"No baseline in the source. Add one, or this stays unconfirmed and off the page.",
			fix: "baseline",
		};
	}
	if (
		!/\d/.test(text) &&
		/\b(synerg(?:y|ies)|impactful|outcomes|cross-functional)\b/i.test(text)
	) {
		return {
			reason:
				"Flagged language and no measurable object — Vitae suggests dropping this line.",
			fix: "rewrite",
		};
	}
	return undefined;
}

export function rewriteImportText(text: string): string {
	let next = text;
	for (const [verb, replacement] of Object.entries(REWRITE_VERBS)) {
		next = next.replace(new RegExp(`\\b${verb}\\b`, "i"), replacement);
	}
	return next;
}

function withSource(
	item: ImportReviewItem,
	sourceText: string | undefined,
	query: string,
): ImportReviewItem {
	if (!sourceText) return item;
	const sourceLine = findSourceLine(sourceText, query);
	return sourceLine ? { ...item, sourceLine } : item;
}

export function flattenProposal(
	proposal: ImportProposal,
	sourceText?: string,
): ImportReviewItem[] {
	const items: ImportReviewItem[] = [];

	for (const [field, label] of CONTACT_FIELDS) {
		const value = proposal.contact[field]?.trim();
		if (!value) continue;
		items.push(
			withSource(
				{
					id: `contact:${field}`,
					section: "contact",
					kind: "contact",
					label,
					value,
				},
				sourceText,
				value,
			),
		);
	}

	proposal.roles.forEach((role, roleIndex) => {
		const dates = role.endDate
			? `${role.startDate} – ${role.endDate}`
			: `${role.startDate} – present`;
		const header = `${role.title}, ${role.employer}`;
		items.push(
			withSource(
				{
					id: `role:${roleIndex}`,
					section: "experience",
					kind: "role",
					label: "Role",
					value: `${header} (${dates})`,
					roleIndex,
				},
				sourceText,
				`${role.title} ${role.employer}`,
			),
		);
		role.bullets.forEach((bullet, bulletIndex) => {
			items.push(
				withSource(
					{
						id: `role:${roleIndex}:bullet:${bulletIndex}`,
						section: "experience",
						kind: "bullet",
						label: role.title,
						value: bullet,
						roleIndex,
						flag: flagImportText(bullet),
					},
					sourceText,
					bullet,
				),
			);
		});
	});

	proposal.projects.forEach((item, index) => {
		items.push(
			withSource(
				{
					id: `project:${index}`,
					section: "projects",
					kind: "project",
					label: "Project",
					value: item.description
						? `${item.name} — ${item.description}`
						: item.name,
				},
				sourceText,
				item.name,
			),
		);
	});

	proposal.education.forEach((item, index) => {
		const value = [item.degree, item.field, item.institution]
			.filter(Boolean)
			.join(", ");
		items.push(
			withSource(
				{
					id: `education:${index}`,
					section: "education",
					kind: "education",
					label: "Education",
					value,
				},
				sourceText,
				item.institution,
			),
		);
	});

	proposal.certifications.forEach((item, index) => {
		items.push(
			withSource(
				{
					id: `cert:${index}`,
					section: "certifications",
					kind: "certification",
					label: "Certification",
					value: item.issuer ? `${item.name}, ${item.issuer}` : item.name,
				},
				sourceText,
				item.name,
			),
		);
	});

	proposal.skills.forEach((name, index) => {
		items.push(
			withSource(
				{
					id: `skill:${index}`,
					section: "skills",
					kind: "skill",
					label: "Skill",
					value: name,
				},
				sourceText,
				name,
			),
		);
	});

	return items;
}

export function sectionProgress(
	items: ImportReviewItem[],
	decisions: Record<string, ImportItemDecision>,
) {
	return IMPORT_SECTIONS.map((section) => {
		const rows = items.filter((item) => item.section === section);
		const done = rows.filter((item) => decisions[item.id]).length;
		return { section, done, total: rows.length };
	}).filter((entry) => entry.total > 0);
}

export function actionOf(
	decisions: Record<string, ImportItemDecision>,
	id: string,
): ImportDecisionAction {
	return decisions[id]?.action ?? "skip";
}

export function splitImportedBullet(text: string) {
	const trimmed = text.replace(/^[-•*]\s*/, "").trim();
	const [action, ...rest] = trimmed.split(/\s+/);
	return {
		action: action || "Did",
		object: rest.join(" ") || trimmed,
	};
}

export type PlannedImport = {
	contact: ImportProposal["contact"] | null;
	roles: Array<{
		employer: string;
		title: string;
		startDate: string;
		endDate: string | null;
		location?: string;
		bullets: Array<{
			text: string;
			confirmed: boolean;
			baseline?: string;
		}>;
	}>;
	education: ImportProposal["education"];
	projects: ImportProposal["projects"];
	certifications: ImportProposal["certifications"];
	skills: string[];
};

export function planImportApply(
	proposal: ImportProposal,
	decisions: Record<string, ImportItemDecision>,
): PlannedImport {
	const contact: ImportProposal["contact"] = {};
	for (const [field] of CONTACT_FIELDS) {
		const value = proposal.contact[field];
		if (!value) continue;
		if (actionOf(decisions, `contact:${field}`) === "discard") continue;
		contact[field] = value;
	}

	const roles: PlannedImport["roles"] = [];
	proposal.roles.forEach((role, roleIndex) => {
		const headerAction = actionOf(decisions, `role:${roleIndex}`);
		const bullets: PlannedImport["roles"][number]["bullets"] = [];
		role.bullets.forEach((bullet, bulletIndex) => {
			const id = `role:${roleIndex}:bullet:${bulletIndex}`;
			const decision = decisions[id];
			const action = decision?.action ?? "skip";
			if (action === "discard") return;
			bullets.push({
				text: decision?.text?.trim() || bullet,
				confirmed: action === "confirm",
				baseline: decision?.baseline?.trim() || undefined,
			});
		});
		if (headerAction === "discard" && bullets.length === 0) return;
		roles.push({
			employer: role.employer,
			title: role.title,
			startDate: role.startDate,
			endDate: role.endDate ?? null,
			location: role.location,
			bullets,
		});
	});

	const education = proposal.education.filter(
		(_, index) => actionOf(decisions, `education:${index}`) !== "discard",
	);
	const projects = proposal.projects.filter(
		(_, index) => actionOf(decisions, `project:${index}`) !== "discard",
	);
	const certifications = proposal.certifications.filter(
		(_, index) => actionOf(decisions, `cert:${index}`) !== "discard",
	);
	const skills = proposal.skills.filter(
		(_, index) => actionOf(decisions, `skill:${index}`) !== "discard",
	);

	const hasContact = Boolean(contact.fullName && contact.email);

	return {
		contact: hasContact ? contact : null,
		roles,
		education,
		projects,
		certifications,
		skills,
	};
}

export function extractorLabel(extractor: string) {
	if (extractor === "unpdf") return "read with unpdf";
	if (extractor === "mammoth") return "read with mammoth";
	if (extractor === "json") return "JSON Resume";
	return "pasted text";
}

export function sectionTitle(section: ImportSection) {
	if (section === "contact") return "Contact";
	if (section === "experience") return "Experience";
	if (section === "projects") return "Projects";
	if (section === "education") return "Education";
	if (section === "certifications") return "Certifications";
	return "Skills";
}
