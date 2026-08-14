import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, rgb } from "pdf-lib";

import { loadFaceBytes } from "#/server/fonts/load";
import { STANDARD_PDF_FONTS } from "#/server/fonts/pdf-source";
import type { ResumeDocument, ResumeFace } from "#/shared";
import { BUNDLED_METRICS } from "#/shared/metrics";
import { PAGE_GEOMETRY, paginate } from "#/shared/paginate";

const INK = rgb(0.09, 0.14, 0.16);
const MUTE = rgb(0.28, 0.34, 0.36);
const BAND = rgb(0.913, 0.91, 0.897);

type EmbeddedPair = { regular: PDFFont; bold: PDFFont };

async function embedFace(
	pdf: PDFDocument,
	face: ResumeFace,
	cache: Map<ResumeFace, EmbeddedPair>,
): Promise<EmbeddedPair> {
	const hit = cache.get(face);
	if (hit) return hit;

	const standard = STANDARD_PDF_FONTS[face];
	if (standard) {
		const pair = {
			regular: await pdf.embedFont(standard.regular),
			bold: await pdf.embedFont(standard.bold),
		};
		cache.set(face, pair);
		return pair;
	}

	const bytes = loadFaceBytes(face);
	if (!bytes) {
		return embedFace(pdf, "times", cache);
	}
	const pair = {
		regular: await pdf.embedFont(bytes.regular, { subset: true }),
		bold: await pdf.embedFont(bytes.bold, { subset: true }),
	};
	cache.set(face, pair);
	return pair;
}

export async function renderPdf(doc: ResumeDocument): Promise<Uint8Array> {
	const design = doc.design;
	const result = paginate(doc, design, BUNDLED_METRICS);
	const geom = PAGE_GEOMETRY[design.paperSize];

	const pdf = await PDFDocument.create();
	pdf.registerFontkit(fontkit);
	const cache = new Map<ResumeFace, EmbeddedPair>();

	for (const page of result.pages) {
		const sheet = pdf.addPage([geom.width, geom.height]);
		for (const block of page.blocks) {
			if (block.kind === "rect") {
				sheet.drawRectangle({
					x: block.x,
					y: geom.height - block.y - block.height,
					width: block.width,
					height: block.height,
					color: BAND,
					borderWidth: 0,
				});
				continue;
			}
			if (block.kind === "rule") {
				const y = geom.height - block.y;
				sheet.drawLine({
					start: { x: block.x, y },
					end: { x: block.x + block.width, y },
					thickness: block.height || 0.6,
					color: MUTE,
				});
				continue;
			}
			if (!block.text) continue;
			const fonts = await embedFace(pdf, block.face, cache);
			const font = block.weight === 600 ? fonts.bold : fonts.regular;
			const color = block.color === "mute" ? MUTE : INK;
			// Shipped TTFs have liga/dlig/clig/hlig stripped, so a single
			// drawText cannot form discretionary ligatures.
			sheet.drawText(block.text, {
				x: block.x,
				y: geom.height - block.y - block.sizePt,
				size: block.sizePt,
				font,
				color,
			});
		}
	}

	const bytes = await pdf.save();
	return Uint8Array.from(bytes);
}
