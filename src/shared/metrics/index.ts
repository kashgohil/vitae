import { cssFontStack as faceCssStack, faceEntry } from "../faces";
import type { ResumeFace } from "../schema/typography";
import arialBold from "./arial-bold.json";
import arialRegular from "./arial-regular.json";
import calibriBold from "./calibri-bold.json";
import calibriRegular from "./calibri-regular.json";
import cambriaBold from "./cambria-bold.json";
import cambriaRegular from "./cambria-regular.json";
import ebGaramondBold from "./eb-garamond-bold.json";
import ebGaramondRegular from "./eb-garamond-regular.json";
import georgiaBold from "./georgia-bold.json";
import georgiaRegular from "./georgia-regular.json";
import ibmPlexSansBold from "./ibm-plex-sans-bold.json";
import ibmPlexSansRegular from "./ibm-plex-sans-regular.json";
import interBold from "./inter-bold.json";
import interRegular from "./inter-regular.json";
import newsreaderBold from "./newsreader-bold.json";
import newsreaderRegular from "./newsreader-regular.json";
import sourceSerifBold from "./source-serif-bold.json";
import sourceSerifRegular from "./source-serif-regular.json";
import timesBold from "./times-bold.json";
import timesRegular from "./times-regular.json";
import verdanaBold from "./verdana-bold.json";
import verdanaRegular from "./verdana-regular.json";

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

function pair(regular: FaceMetrics, bold: FaceMetrics): FacePair {
	return { regular, bold };
}

export const BUNDLED_METRICS: MetricsTable = {
	times: pair(timesRegular, timesBold),
	arial: pair(arialRegular, arialBold),
	georgia: pair(georgiaRegular, georgiaBold),
	cambria: pair(cambriaRegular, cambriaBold),
	calibri: pair(calibriRegular, calibriBold),
	verdana: pair(verdanaRegular, verdanaBold),
	"source-serif": pair(sourceSerifRegular, sourceSerifBold),
	"eb-garamond": pair(ebGaramondRegular, ebGaramondBold),
	newsreader: pair(newsreaderRegular, newsreaderBold),
	"ibm-plex-sans": pair(ibmPlexSansRegular, ibmPlexSansBold),
	inter: pair(interRegular, interBold),
};

export function facePair(metrics: MetricsTable, face: ResumeFace): FacePair {
	const key = faceEntry(face).metricsKey;
	return metrics[key] ?? metrics.times ?? pair(timesRegular, timesBold);
}

export function cssFontStack(face: ResumeFace): string {
	return faceCssStack(face);
}

/**
 * The PDF draws a run's baseline `baseline` below the block top, which is its
 * own size unless it was set to share a row with something larger. A DOM line
 * box puts its baseline at half-leading + ascent, so this is the line height
 * that lands it in the same place — the descent cancels out.
 */
export function baselineLineHeight(
	metrics: FaceMetrics,
	sizePt: number,
	baseline: number = sizePt,
): number {
	const ascent = metrics.ascent / metrics.unitsPerEm;
	const descent = Math.abs(metrics.descent) / metrics.unitsPerEm;
	return 2 * baseline - sizePt * (ascent - descent);
}
