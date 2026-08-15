import {
	FACE_LABEL as FACE_LABEL_FROM_FACES,
	docxPageBreakLabel as faceDocxPageBreakLabel,
	faceEntry,
	forcesDocxPageBreaks as faceForcesDocxPageBreaks,
	PICKABLE_FACES as PICKABLE_FACES_FROM_FACES,
} from "./faces";
import { DEFAULT_SECTIONS, type ResumeDesign } from "./schema/design";
import type { SectionId, TemplateId, TemplateSpec } from "./schema/template";
import type { ResumeFace } from "./schema/typography";

export const TEMPLATE_ORDER = [
	"standard",
	"compact",
	"banner",
	"sidebar",
	"executive",
	"skills-first",
	"academic",
] as const satisfies readonly TemplateId[];

export const TEMPLATE_LABEL: Record<TemplateId, string> = {
	standard: "Standard",
	compact: "Compact",
	banner: "Banner",
	sidebar: "Sidebar",
	executive: "Executive",
	"skills-first": "Skills first",
	academic: "Academic",
};

export const PICKABLE_FACES = PICKABLE_FACES_FROM_FACES;
export const FACE_LABEL = FACE_LABEL_FROM_FACES;

export const SECTION_LABEL: Record<SectionId, string> = {
	summary: "Summary",
	experience: "Experience",
	projects: "Projects",
	publications: "Publications",
	education: "Education",
	certifications: "Certifications",
	skills: "Skills",
};

export const DENSITY_SCALE = {
	tight: 0.72,
	normal: 1,
	airy: 1.32,
} as const;

export function forcesDocxPageBreaks(face: ResumeFace): boolean {
	return faceForcesDocxPageBreaks(face);
}

export function docxPageBreakLabel(face: ResumeFace): string {
	return faceDocxPageBreakLabel(face);
}

export function clampSizePt(sizePt: number, range: [number, number]): number {
	return Math.min(range[1], Math.max(range[0], sizePt));
}

export function intersectSizeRange(
	left: [number, number],
	right: [number, number],
): [number, number] {
	const lo = Math.max(left[0], right[0]);
	const hi = Math.min(left[1], right[1]);
	return lo <= hi ? [lo, hi] : left;
}

export function typographySizeRange(
	template: TemplateId,
	face: ResumeFace,
): [number, number] {
	return intersectSizeRange(
		TEMPLATE_REGISTRY[template].sizeRange,
		faceEntry(face).sizeRange,
	);
}

export function clampTypographySize(
	sizePt: number,
	template: TemplateId,
	face: ResumeFace,
): number {
	return clampSizePt(sizePt, typographySizeRange(template, face));
}

export function sizeClampNote(
	requested: number,
	applied: number,
	template: TemplateId,
	face: ResumeFace,
): string | null {
	if (requested === applied) return null;
	const range = typographySizeRange(template, face);
	return `${TEMPLATE_LABEL[template]} × ${FACE_LABEL[face]}: ${requested} pt is outside ${range[0]}–${range[1]}. Using ${applied}.`;
}

export function sectionsEqual(
	left: readonly string[],
	right: readonly string[],
): boolean {
	return (
		left.length === right.length &&
		left.every((id, index) => id === right[index])
	);
}

export function defaultSectionsFor(template: TemplateId): SectionId[] {
	if (template === "academic") {
		return [
			"summary",
			"education",
			"experience",
			"projects",
			"publications",
			"certifications",
			"skills",
		];
	}
	if (template === "skills-first") {
		return [
			"skills",
			"summary",
			"experience",
			"projects",
			"publications",
			"education",
			"certifications",
		];
	}
	return [...DEFAULT_SECTIONS];
}

const LEGACY_DEFAULT_SECTIONS: SectionId[] = [
	"summary",
	"experience",
	"education",
	"certifications",
	"skills",
];

const AUTO_SECTION_ORDERS: SectionId[][] = [
	[...DEFAULT_SECTIONS],
	LEGACY_DEFAULT_SECTIONS,
	defaultSectionsFor("academic"),
	["summary", "education", "experience", "certifications", "skills"],
	defaultSectionsFor("skills-first"),
	["skills", "summary", "experience", "education", "certifications"],
];

export function applyFace(
	design: ResumeDesign,
	face: ResumeFace,
): ResumeDesign {
	return {
		...design,
		typography: {
			...design.typography,
			face,
			docxFallback: undefined,
			sizePt: clampTypographySize(
				design.typography.sizePt,
				design.template,
				face,
			),
		},
	};
}

export function applyTemplate(
	design: ResumeDesign,
	template: TemplateId,
): ResumeDesign {
	const auto = AUTO_SECTION_ORDERS.some((order) =>
		sectionsEqual(design.sections, order),
	);
	return {
		...design,
		template,
		typography: {
			...design.typography,
			sizePt: clampTypographySize(
				design.typography.sizePt,
				template,
				design.typography.face,
			),
		},
		sections: auto ? defaultSectionsFor(template) : design.sections,
	};
}

export const TEMPLATE_REGISTRY: Record<TemplateId, TemplateSpec> = {
	standard: {
		id: "standard",
		columns: 1,
		header: "centered",
		rule: "full",
		dates: "right",
		heading: "small-caps",
		entry: "split",
		body: "justified",
		skills: "grouped",
		density: "normal",
		atsRisk: "safe",
		maxPages: 2,
		sizeRange: [10, 11.5],
	},
	compact: {
		id: "compact",
		columns: 1,
		header: "inline",
		rule: "none",
		dates: "right",
		heading: "plain",
		entry: "joined",
		body: "ragged",
		skills: "list",
		density: "tight",
		atsRisk: "safe",
		maxPages: 1,
		sizeRange: [9.5, 10.5],
	},
	banner: {
		id: "banner",
		columns: 1,
		header: "banner",
		rule: "underline",
		dates: "under",
		heading: "plain",
		entry: "joined",
		body: "ragged",
		skills: "list",
		density: "normal",
		atsRisk: "safe",
		maxPages: 2,
		sizeRange: [10, 11.5],
	},
	sidebar: {
		id: "sidebar",
		columns: 2,
		sidebar: {
			side: "right",
			widthPct: 34,
			sections: ["skills", "projects", "education", "certifications"],
		},
		header: "stacked",
		rule: "underline",
		dates: "under",
		heading: "plain",
		entry: "joined",
		body: "ragged",
		skills: "list",
		density: "normal",
		atsRisk: "risk",
		maxPages: 2,
		sizeRange: [9.5, 11],
	},
	executive: {
		id: "executive",
		columns: 1,
		header: "stacked",
		rule: "underline",
		dates: "under",
		heading: "plain",
		entry: "joined",
		body: "ragged",
		skills: "list",
		density: "airy",
		atsRisk: "safe",
		maxPages: 2,
		sizeRange: [10.5, 11.5],
	},
	"skills-first": {
		id: "skills-first",
		columns: 1,
		header: "stacked",
		rule: "underline",
		dates: "right",
		heading: "plain",
		entry: "condensed",
		body: "ragged",
		skills: "grouped",
		density: "normal",
		atsRisk: "caution",
		maxPages: 2,
		sizeRange: [10, 11],
	},
	academic: {
		id: "academic",
		columns: 1,
		header: "stacked",
		rule: "underline",
		dates: "right",
		heading: "plain",
		entry: "joined",
		body: "ragged",
		skills: "list",
		density: "normal",
		atsRisk: "n/a",
		maxPages: null,
		sizeRange: [10, 11.5],
	},
};
