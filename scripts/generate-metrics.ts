/**
 * Extract Standard-14 advance widths for `times` (Times-Roman) and
 * `arial` (Helvetica). Those two faces are never embedded — pdf-lib's
 * metrics are authoritative. Later faces (phase 09) add .ttf + fontkit.
 *
 *   bun scripts/generate-metrics.ts           write JSON
 *   bun scripts/generate-metrics.ts --check   fail if a table is stale
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { PDFDocument, StandardFonts } from "pdf-lib";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "../src/shared/metrics");

const FACES = [
	{
		face: "times",
		weight: "regular",
		standard: StandardFonts.TimesRoman,
		file: "times-regular.json",
	},
	{
		face: "times",
		weight: "bold",
		standard: StandardFonts.TimesRomanBold,
		file: "times-bold.json",
	},
	{
		face: "arial",
		weight: "regular",
		standard: StandardFonts.Helvetica,
		file: "arial-regular.json",
	},
	{
		face: "arial",
		weight: "bold",
		standard: StandardFonts.HelveticaBold,
		file: "arial-bold.json",
	},
] as const;

export type FaceMetricsFile = {
	face: string;
	weight: "regular" | "bold";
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

export async function extractStandardMetrics(
	standard: StandardFonts,
	meta: { face: string; weight: "regular" | "bold" },
): Promise<FaceMetricsFile> {
	const pdf = await PDFDocument.create();
	const font = await pdf.embedFont(standard);
	const source = `pdf-lib:${standard}`;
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

async function writeAll() {
	await mkdir(outDir, { recursive: true });
	for (const face of FACES) {
		const json = await extractStandardMetrics(face.standard, face);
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
		const fresh = await extractStandardMetrics(face.standard, face);
		if (recorded.sourceHash !== fresh.sourceHash) {
			failures.push(
				`${face.file}: sourceHash ${recorded.sourceHash} != ${fresh.sourceHash}`,
			);
		}
	}
	if (failures.length > 0) {
		console.error("Stale font metrics:\n" + failures.map((line) => `  ${line}`).join("\n"));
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
