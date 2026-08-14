import type { ResumeFace, ResumeTypography } from "./schema/typography";

export type FaceTier = "universal" | "system" | "editorial";

export type FaceEntry = {
	id: ResumeFace;
	label: string;
	tier: FaceTier;
	docxName: string;
	/** System face Word should fall back to when this face is not installed. */
	docxFallback: ResumeFace | null;
	sizeRange: [number, number];
	cssFamily: string;
	metricsKey: ResumeFace;
	pdfKind: "standard" | "file";
	/** Family actually embedded in the PDF, when different from `label`. */
	substitute?: string;
};

export const FACE_TIER_ORDER = [
	"universal",
	"system",
	"editorial",
] as const satisfies readonly FaceTier[];

export const FACE_TIER_COPY: Record<
	FaceTier,
	{ title: string; blurb: string }
> = {
	universal: {
		title: "Universal",
		blurb:
			"Installed everywhere. The PDF and the Word file use the same metrics.",
	},
	system: {
		title: "System",
		blurb:
			"The PDF embeds a licensed twin so lines break in the same places. Word names the original.",
	},
	editorial: {
		title: "Editorial",
		blurb:
			"The PDF carries the face. Word names it and falls back unless the recruiter has it installed.",
	},
};

export const FACE_ORDER = [
	"times",
	"arial",
	"georgia",
	"cambria",
	"calibri",
	"verdana",
	"source-serif",
	"eb-garamond",
	"newsreader",
	"ibm-plex-sans",
	"inter",
] as const satisfies readonly ResumeFace[];

export const FACE_REGISTRY: Record<ResumeFace, FaceEntry> = {
	times: {
		id: "times",
		label: "Times",
		tier: "universal",
		docxName: "Times New Roman",
		docxFallback: null,
		sizeRange: [10, 12],
		cssFamily: "Times New Roman",
		metricsKey: "times",
		pdfKind: "standard",
	},
	arial: {
		id: "arial",
		label: "Arial",
		tier: "universal",
		docxName: "Arial",
		docxFallback: null,
		sizeRange: [10, 11.5],
		cssFamily: "Arial",
		metricsKey: "arial",
		pdfKind: "standard",
	},
	georgia: {
		id: "georgia",
		label: "Georgia",
		tier: "system",
		docxName: "Georgia",
		docxFallback: null,
		sizeRange: [10, 11.5],
		cssFamily: "Vitae Georgia",
		metricsKey: "georgia",
		pdfKind: "file",
		substitute: "Gelasio",
	},
	cambria: {
		id: "cambria",
		label: "Cambria",
		tier: "system",
		docxName: "Cambria",
		docxFallback: null,
		sizeRange: [10, 11.5],
		cssFamily: "Vitae Cambria",
		metricsKey: "cambria",
		pdfKind: "file",
		substitute: "Caladea",
	},
	calibri: {
		id: "calibri",
		label: "Calibri",
		tier: "system",
		docxName: "Calibri",
		docxFallback: null,
		sizeRange: [10, 11.5],
		cssFamily: "Vitae Calibri",
		metricsKey: "calibri",
		pdfKind: "file",
		substitute: "Carlito",
	},
	verdana: {
		id: "verdana",
		label: "Verdana",
		tier: "system",
		docxName: "Verdana",
		docxFallback: null,
		sizeRange: [9.5, 11],
		cssFamily: "Vitae Verdana",
		metricsKey: "verdana",
		pdfKind: "file",
		substitute: "DejaVu Sans",
	},
	"source-serif": {
		id: "source-serif",
		label: "Source Serif",
		tier: "editorial",
		docxName: "Source Serif 4",
		docxFallback: "georgia",
		sizeRange: [10, 11.5],
		cssFamily: "Vitae Source Serif",
		metricsKey: "source-serif",
		pdfKind: "file",
	},
	"eb-garamond": {
		id: "eb-garamond",
		label: "EB Garamond",
		tier: "editorial",
		docxName: "EB Garamond",
		docxFallback: "georgia",
		sizeRange: [10.5, 12],
		cssFamily: "Vitae EB Garamond",
		metricsKey: "eb-garamond",
		pdfKind: "file",
	},
	newsreader: {
		id: "newsreader",
		label: "Newsreader",
		tier: "editorial",
		docxName: "Newsreader",
		docxFallback: "georgia",
		sizeRange: [10, 11.5],
		cssFamily: "Vitae Newsreader",
		metricsKey: "newsreader",
		pdfKind: "file",
	},
	"ibm-plex-sans": {
		id: "ibm-plex-sans",
		label: "IBM Plex Sans",
		tier: "editorial",
		docxName: "IBM Plex Sans",
		docxFallback: "calibri",
		sizeRange: [10, 11.5],
		cssFamily: "Vitae IBM Plex Sans",
		metricsKey: "ibm-plex-sans",
		pdfKind: "file",
	},
	inter: {
		id: "inter",
		label: "Inter",
		tier: "editorial",
		docxName: "Inter",
		docxFallback: "calibri",
		sizeRange: [10, 11.5],
		cssFamily: "Inter",
		metricsKey: "inter",
		pdfKind: "file",
	},
};

export const PICKABLE_FACES = FACE_ORDER;

export const FACE_LABEL: Record<ResumeFace, string> = {
	times: FACE_REGISTRY.times.label,
	arial: FACE_REGISTRY.arial.label,
	georgia: FACE_REGISTRY.georgia.label,
	cambria: FACE_REGISTRY.cambria.label,
	calibri: FACE_REGISTRY.calibri.label,
	verdana: FACE_REGISTRY.verdana.label,
	"source-serif": FACE_REGISTRY["source-serif"].label,
	"eb-garamond": FACE_REGISTRY["eb-garamond"].label,
	newsreader: FACE_REGISTRY.newsreader.label,
	"ibm-plex-sans": FACE_REGISTRY["ibm-plex-sans"].label,
	inter: FACE_REGISTRY.inter.label,
};

const UNIVERSAL_SYSTEM = new Set<ResumeFace>(
	FACE_ORDER.filter((id) => FACE_REGISTRY[id].tier !== "editorial"),
);

export function faceEntry(face: ResumeFace): FaceEntry {
	return FACE_REGISTRY[face] ?? FACE_REGISTRY.times;
}

export function isEditorialFace(face: ResumeFace): boolean {
	return faceEntry(face).tier === "editorial";
}

export function forcesDocxPageBreaks(face: ResumeFace): boolean {
	return UNIVERSAL_SYSTEM.has(face);
}

export function docxPageBreakLabel(face: ResumeFace): string {
	return forcesDocxPageBreaks(face)
		? "Page breaks match the preview."
		: "Word will reflow this face.";
}

export function cssFontStack(face: ResumeFace): string {
	const entry = faceEntry(face);
	if (entry.id === "times") return '"Times New Roman", Times, serif';
	if (entry.id === "arial") return "Arial, Helvetica, sans-serif";
	if (entry.id === "inter") return "Inter, system-ui, sans-serif";
	return `"${entry.cssFamily}"`;
}

export type DocxFontChoice = {
	primary: string;
	fallback: string | null;
	flattened: boolean;
};

export function resolveDocxFont(typography: ResumeTypography): DocxFontChoice {
	const entry = faceEntry(typography.face);
	if (typography.docxFallback) {
		return {
			primary: faceEntry(typography.docxFallback).docxName,
			fallback: null,
			flattened: true,
		};
	}
	const fallbackId = entry.docxFallback;
	return {
		primary: entry.docxName,
		fallback: fallbackId ? faceEntry(fallbackId).docxName : null,
		flattened: false,
	};
}

export function docxFallbackFace(face: ResumeFace): ResumeFace | null {
	return faceEntry(face).docxFallback;
}

export function docxConsequence(typography: ResumeTypography): string {
	const choice = resolveDocxFont(typography);
	const label = faceEntry(typography.face).label;
	if (choice.flattened && typography.docxFallback) {
		return `Word file uses ${faceEntry(typography.docxFallback).label}. The PDF still uses ${label}.`;
	}
	if (choice.fallback) {
		return `Word names ${choice.primary} and falls back to ${choice.fallback} if it is missing.`;
	}
	return `Word uses ${choice.primary}, which is installed everywhere.`;
}
