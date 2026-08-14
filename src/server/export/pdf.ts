import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

import type { ResumeDocument } from "#/shared";
import { BUNDLED_METRICS, resolveLayoutFace } from "#/shared/metrics";
import { PAGE_GEOMETRY, paginate } from "#/shared/paginate";

const INK = rgb(0.09, 0.14, 0.16);
const MUTE = rgb(0.28, 0.34, 0.36);
const BAND = rgb(0.913, 0.91, 0.897);

export async function renderPdf(doc: ResumeDocument): Promise<Uint8Array> {
	const design = doc.design;
	const result = paginate(doc, design, BUNDLED_METRICS);
	const geom = PAGE_GEOMETRY[design.paperSize];
	const times = resolveLayoutFace(design.typography.face) === "times";

	const pdf = await PDFDocument.create();
	const regular = await pdf.embedFont(
		times ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
	);
	const bold = await pdf.embedFont(
		times ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
	);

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
			const font = block.weight === 600 ? bold : regular;
			const color = block.color === "mute" ? MUTE : INK;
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
