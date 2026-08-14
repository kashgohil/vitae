import type { ResumeFace } from "../schema/typography";
import arialBold from "./arial-bold.json";
import arialRegular from "./arial-regular.json";
import timesBold from "./times-bold.json";
import timesRegular from "./times-regular.json";

export type FaceMetrics = {
	unitsPerEm: number;
	ascent: number;
	descent: number;
	lineGap: number;
	widths: Record<string, number>;
	fallbackWidth: number;
	sourceHash?: string;
	source?: string;
};

export type FacePair = {
	regular: FaceMetrics;
	bold: FaceMetrics;
};

export type MetricsTable = Record<string, FacePair>;

const times: FacePair = {
	regular: timesRegular,
	bold: timesBold,
};

const arial: FacePair = {
	regular: arialRegular,
	bold: arialBold,
};

export const BUNDLED_METRICS: MetricsTable = {
	times,
	arial,
};

const SANS_FACES = new Set<ResumeFace>([
	"arial",
	"calibri",
	"verdana",
	"ibm-plex-sans",
	"inter",
]);

export function resolveLayoutFace(face: ResumeFace): "times" | "arial" {
	return SANS_FACES.has(face) ? "arial" : "times";
}

export function facePair(metrics: MetricsTable, face: ResumeFace): FacePair {
	const layout = resolveLayoutFace(face);
	return metrics[layout] ?? metrics.times ?? times;
}

export function cssFontStack(face: ResumeFace): string {
	return resolveLayoutFace(face) === "times"
		? '"Times New Roman", Times, serif'
		: "Arial, Helvetica, sans-serif";
}
