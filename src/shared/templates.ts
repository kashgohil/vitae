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

export const PICKABLE_FACES = [
	"times",
	"arial",
] as const satisfies readonly ResumeFace[];

export const FACE_LABEL: Record<ResumeFace, string> = {
	times: "Times",
	arial: "Arial",
	georgia: "Georgia",
	cambria: "Cambria",
	calibri: "Calibri",
	verdana: "Verdana",
	"source-serif": "Source Serif",
	"eb-garamond": "EB Garamond",
	newsreader: "Newsreader",
	"ibm-plex-sans": "IBM Plex Sans",
	inter: "Inter",
};

export const SECTION_LABEL: Record<SectionId, string> = {
	summary: "Summary",
	experience: "Experience",
	education: "Education",
	certifications: "Certifications",
	skills: "Skills",
};

export const DENSITY_SCALE = {
	tight: 0.72,
	normal: 1,
	airy: 1.32,
} as const;

const UNIVERSAL_SYSTEM_FACES = new Set<ResumeFace>([
	"times",
	"arial",
	"georgia",
	"cambria",
	"calibri",
	"verdana",
]);

export function forcesDocxPageBreaks(face: ResumeFace): boolean {
	return UNIVERSAL_SYSTEM_FACES.has(face);
}

export function docxPageBreakLabel(face: ResumeFace): string {
	return forcesDocxPageBreaks(face)
		? "Page breaks match the preview."
		: "Word will reflow this face.";
}

export function clampSizePt(sizePt: number, range: [number, number]): number {
	return Math.min(range[1], Math.max(range[0], sizePt));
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
		return ["summary", "education", "experience", "certifications", "skills"];
	}
	if (template === "skills-first") {
		return ["skills", "summary", "experience", "education", "certifications"];
	}
	return [...DEFAULT_SECTIONS];
}

const AUTO_SECTION_ORDERS: SectionId[][] = [
	[...DEFAULT_SECTIONS],
	defaultSectionsFor("academic"),
	defaultSectionsFor("skills-first"),
];

export function applyTemplate(
	design: ResumeDesign,
	template: TemplateId,
): ResumeDesign {
	const spec = TEMPLATE_REGISTRY[template];
	const auto = AUTO_SECTION_ORDERS.some((order) =>
		sectionsEqual(design.sections, order),
	);
	return {
		...design,
		template,
		typography: {
			...design.typography,
			sizePt: clampSizePt(design.typography.sizePt, spec.sizeRange),
		},
		sections: auto ? defaultSectionsFor(template) : design.sections,
	};
}

export const TEMPLATE_REGISTRY: Record<TemplateId, TemplateSpec> = {
	standard: {
		id: "standard",
		columns: 1,
		header: "stacked",
		rule: "underline",
		dates: "under",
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
			sections: ["skills", "education", "certifications"],
		},
		header: "stacked",
		rule: "underline",
		dates: "under",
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
		density: "normal",
		atsRisk: "n/a",
		maxPages: null,
		sizeRange: [10, 11.5],
	},
};
