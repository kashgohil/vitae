/**
 * Extract advance widths for every resume face.
 *
 * Universal faces (times, arial) use PDF Standard-14 — pdf-lib's metrics
 * are authoritative. Every other face is read from the TTF that the PDF
 * embedder ships, so preview and export cannot drift.
 *
 *   bun scripts/generate-metrics.ts           write JSON
 *   bun scripts/generate-metrics.ts --check   fail if a table is stale
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "../src/shared/metrics");
const fontsDir = join(here, "../src/server/fonts");

type Weight = "regular" | "bold";

type StandardFace = {
	kind: "standard";
	face: string;
	weight: Weight;
	standard: StandardFonts;
	file: string;
};

type FileFace = {
	kind: "file";
	face: string;
	weight: Weight;
	ttf: string;
	file: string;
};

const FACES: Array<StandardFace | FileFace> = [
	{
		kind: "standard",
		face: "times",
		weight: "regular",
		standard: StandardFonts.TimesRoman,
		file: "times-regular.json",
	},
	{
		kind: "standard",
		face: "times",
		weight: "bold",
		standard: StandardFonts.TimesRomanBold,
		file: "times-bold.json",
	},
	{
		kind: "standard",
		face: "arial",
		weight: "regular",
		standard: StandardFonts.Helvetica,
		file: "arial-regular.json",
	},
	{
		kind: "standard",
		face: "arial",
		weight: "bold",
		standard: StandardFonts.HelveticaBold,
		file: "arial-bold.json",
	},
	{
		kind: "file",
		face: "georgia",
		weight: "regular",
		ttf: "georgia-regular.ttf",
		file: "georgia-regular.json",
	},
	{
		kind: "file",
		face: "georgia",
		weight: "bold",
		ttf: "georgia-bold.ttf",
		file: "georgia-bold.json",
	},
	{
		kind: "file",
		face: "cambria",
		weight: "regular",
		ttf: "cambria-regular.ttf",
		file: "cambria-regular.json",
	},
	{
		kind: "file",
		face: "cambria",
		weight: "bold",
		ttf: "cambria-bold.ttf",
		file: "cambria-bold.json",
	},
	{
		kind: "file",
		face: "calibri",
		weight: "regular",
		ttf: "calibri-regular.ttf",
		file: "calibri-regular.json",
	},
	{
		kind: "file",
		face: "calibri",
		weight: "bold",
		ttf: "calibri-bold.ttf",
		file: "calibri-bold.json",
	},
	{
		kind: "file",
		face: "verdana",
		weight: "regular",
		ttf: "verdana-regular.ttf",
		file: "verdana-regular.json",
	},
	{
		kind: "file",
		face: "verdana",
		weight: "bold",
		ttf: "verdana-bold.ttf",
		file: "verdana-bold.json",
	},
	{
		kind: "file",
		face: "source-serif",
		weight: "regular",
		ttf: "source-serif-regular.ttf",
		file: "source-serif-regular.json",
	},
	{
		kind: "file",
		face: "source-serif",
		weight: "bold",
		ttf: "source-serif-bold.ttf",
		file: "source-serif-bold.json",
	},
	{
		kind: "file",
		face: "eb-garamond",
		weight: "regular",
		ttf: "eb-garamond-regular.ttf",
		file: "eb-garamond-regular.json",
	},
	{
		kind: "file",
		face: "eb-garamond",
		weight: "bold",
		ttf: "eb-garamond-bold.ttf",
		file: "eb-garamond-bold.json",
	},
	{
		kind: "file",
		face: "newsreader",
		weight: "regular",
		ttf: "newsreader-regular.ttf",
		file: "newsreader-regular.json",
	},
	{
		kind: "file",
		face: "newsreader",
		weight: "bold",
		ttf: "newsreader-bold.ttf",
		file: "newsreader-bold.json",
	},
	{
		kind: "file",
		face: "ibm-plex-sans",
		weight: "regular",
		ttf: "ibm-plex-sans-regular.ttf",
		file: "ibm-plex-sans-regular.json",
	},
	{
		kind: "file",
		face: "ibm-plex-sans",
		weight: "bold",
		ttf: "ibm-plex-sans-bold.ttf",
		file: "ibm-plex-sans-bold.json",
	},
	{
		kind: "file",
		face: "inter",
		weight: "regular",
		ttf: "inter-regular.ttf",
		file: "inter-regular.json",
	},
	{
		kind: "file",
		face: "inter",
		weight: "bold",
		ttf: "inter-bold.ttf",
		file: "inter-bold.json",
	},
];

export type FaceMetricsFile = {
	face: string;
	weight: Weight;
	source: string;
	sourceHash: string;
	unitsPerEm: number;
	ascent: number;
	descent: number;
	lineGap: number;
	widths: Record<string, number>;
	fallbackWidth: number;
};

export function hashMetricsPayload(input: {
	source: string;
	unitsPerEm: number;
	ascent: number;
	descent: number;
	lineGap: number;
	widths: Record<string, number>;
	fallbackWidth: number;
}): string {
	const widths = Object.entries(input.widths)
		.sort(([a], [b]) => Number(a) - Number(b))
		.map(([cp, w]) => `${cp}:${w}`)
		.join(",");
	return createHash("sha256")
		.update(
			[
				input.source,
				input.unitsPerEm,
				input.ascent,
				input.descent,
				input.lineGap,
				input.fallbackWidth,
				widths,
			].join("|"),
		)
		.digest("hex");
}

function fileHash(bytes: Uint8Array): string {
	return createHash("sha256").update(bytes).digest("hex").slice(0, 16);
}

async function metricsFromFont(
	font: PDFFont,
	source: string,
	meta: { face: string; weight: Weight },
): Promise<FaceMetricsFile> {
	const widths: Record<string, number> = {};

	for (const cp of font.getCharacterSet()) {
		const glyph = String.fromCodePoint(cp);
		try {
			font.encodeText(glyph);
		} catch {
			continue;
		}
		widths[String(cp)] = Math.round(font.widthOfTextAtSize(glyph, 1000));
	}

	const ascent = Math.round(font.heightAtSize(1000, { descender: false }));
	const full = font.heightAtSize(1000, { descender: true });
	const descent = Math.round(ascent - full);
	const payload = {
		source,
		unitsPerEm: 1000,
		ascent,
		descent,
		lineGap: 0,
		widths,
		fallbackWidth: 500,
	};

	return {
		face: meta.face,
		weight: meta.weight,
		...payload,
		sourceHash: hashMetricsPayload(payload),
	};
}

export async function extractStandardMetrics(
	standard: StandardFonts,
	meta: { face: string; weight: Weight },
): Promise<FaceMetricsFile> {
	const pdf = await PDFDocument.create();
	const font = await pdf.embedFont(standard);
	return metricsFromFont(font, `pdf-lib:${standard}`, meta);
}

export async function extractFileMetrics(
	ttf: string,
	meta: { face: string; weight: Weight },
): Promise<FaceMetricsFile> {
	const bytes = new Uint8Array(await readFile(join(fontsDir, ttf)));
	const pdf = await PDFDocument.create();
	pdf.registerFontkit(fontkit);
	const font = await pdf.embedFont(bytes, { subset: false });
	return metricsFromFont(font, `file:${ttf}:${fileHash(bytes)}`, meta);
}

async function extract(face: StandardFace | FileFace): Promise<FaceMetricsFile> {
	if (face.kind === "standard") {
		return extractStandardMetrics(face.standard, face);
	}
	return extractFileMetrics(face.ttf, face);
}

async function writeAll() {
	await mkdir(outDir, { recursive: true });
	for (const face of FACES) {
		const json = await extract(face);
		const path = join(outDir, face.file);
		await writeFile(path, `${JSON.stringify(json, null, "\t")}\n`);
		console.log(`wrote ${face.file} (${Object.keys(json.widths).length} glyphs)`);
	}
}

async function checkAll() {
	const failures: string[] = [];
	for (const face of FACES) {
		const path = join(outDir, face.file);
		let recorded: FaceMetricsFile;
		try {
			recorded = JSON.parse(await readFile(path, "utf8")) as FaceMetricsFile;
		} catch (error) {
			failures.push(`${face.file}: missing or unreadable (${error})`);
			continue;
		}
		const fresh = await extract(face);
		if (recorded.sourceHash !== fresh.sourceHash) {
			failures.push(
				`${face.file}: sourceHash ${recorded.sourceHash} != ${fresh.sourceHash}`,
			);
		}
	}
	if (failures.length > 0) {
		console.error(
			"Stale font metrics:\n" + failures.map((line) => `  ${line}`).join("\n"),
		);
		process.exit(1);
	}
	console.log("metrics ok");
}

if (import.meta.main) {
	if (process.argv.includes("--check")) {
		await checkAll();
	} else {
		await writeAll();
	}
}
