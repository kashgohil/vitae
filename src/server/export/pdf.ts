import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, rgb } from "pdf-lib";

import { loadFaceBytes } from "#/server/fonts/load";
import { STANDARD_PDF_FONTS } from "#/server/fonts/pdf-source";
import type { ResumeDocument, ResumeFace } from "#/shared";
import { BUNDLED_METRICS } from "#/shared/metrics";
import { PAGE_GEOMETRY, paginate, SMALL_CAPS } from "#/shared/paginate";

const INK = rgb(0.09, 0.14, 0.16);
const MUTE = rgb(0.28, 0.34, 0.36);
const BAND = rgb(0.913, 0.91, 0.897);
/**
 * The blue a printed resume has always used for an address you can follow.
 * Keep in step with --paper-link in src/styles.css and the docx writer.
 */
const LINK = rgb(0.043, 0.239, 0.569);

/**
 * The upright, the bold, and -- where the face has one to embed -- the italic.
 * Only the Standard-14 pair ships a slanted cut here; the rest fall back to
 * their upright, which is a face short of the design, not a broken file.
 */
type EmbeddedPair = { regular: PDFFont; bold: PDFFont; italic: PDFFont };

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
			italic: await pdf.embedFont(standard.italic),
		};
		cache.set(face, pair);
		return pair;
	}

	const bytes = loadFaceBytes(face);
	if (!bytes) {
		return embedFace(pdf, "times", cache);
	}
	const regular = await pdf.embedFont(bytes.regular, { subset: true });
	const pair = {
		regular,
		bold: await pdf.embedFont(bytes.bold, { subset: true }),
		italic: regular,
	};
	cache.set(face, pair);
	return pair;
}

type DrawText = (text: string, x: number, size: number) => void;

/**
 * No face here ships a small-capital cut, so the label is drawn as its initial
 * at full size and the rest as capitals at `SMALL_CAPS` of it -- the same two
 * measures the engine added up when it sized the rule underneath.
 */
function drawSmallCaps(
	text: string,
	x: number,
	size: number,
	font: PDFFont,
	draw: DrawText,
): void {
	const head = text.slice(0, 1);
	const rest = text.slice(1).toUpperCase();
	draw(head, x, size);
	if (!rest) return;
	draw(rest, x + font.widthOfTextAtSize(head, size), size * SMALL_CAPS);
}

/**
 * The line was measured to fall short of the measure; justifying it spends
 * that shortfall on the word spaces, evenly, so both edges land flush.
 */
function drawJustified(
	text: string,
	x: number,
	width: number,
	size: number,
	font: PDFFont,
	draw: DrawText,
): void {
	const words = text.split(" ").filter(Boolean);
	const slack = width - font.widthOfTextAtSize(text, size);
	if (words.length < 2 || slack <= 0) {
		draw(text, x, size);
		return;
	}
	const space = font.widthOfTextAtSize(" ", size) + slack / (words.length - 1);
	let cursor = x;
	for (const word of words) {
		draw(word, cursor, size);
		cursor += font.widthOfTextAtSize(word, size) + space;
	}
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
			const font =
				block.weight === 600
					? fonts.bold
					: block.italic
						? fonts.italic
						: fonts.regular;
			const color =
				block.color === "mute" ? MUTE : block.color === "link" ? LINK : INK;
			const y = geom.height - block.y - (block.baseline ?? block.sizePt);
			// Shipped TTFs have liga/dlig/clig/hlig stripped, so a single
			// drawText cannot form discretionary ligatures.
			const draw = (text: string, x: number, size: number) =>
				sheet.drawText(text, { x, y, size, font, color });

			if (block.smallCaps) {
				drawSmallCaps(block.text, block.x, block.sizePt, font, draw);
				continue;
			}
			if (block.justify) {
				drawJustified(
					block.text,
					block.x,
					block.width,
					block.sizePt,
					font,
					draw,
				);
				continue;
			}
			draw(block.text, block.x, block.sizePt);
		}
	}

	const bytes = await pdf.save();
	return Uint8Array.from(bytes);
}
