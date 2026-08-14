import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

import type { ResumeDocument } from "#/shared";
import { contactLine, formatYearMonthRange } from "#/shared/plain-text";

const PAGE = { width: 612, height: 792 };
const MARGIN = 54;
const BODY = 10;
const LEADING = 13;

function winAnsi(text: string) {
	return text
		.replaceAll("•", "-")
		.replaceAll("–", "-")
		.replaceAll("—", "-")
		.replaceAll("’", "'")
		.replaceAll("‘", "'")
		.replaceAll("“", '"')
		.replaceAll("”", '"')
		.replaceAll("·", "|");
}

function wrap(
	text: string,
	font: { widthOfTextAtSize: (t: string, s: number) => number },
	size: number,
	max: number,
) {
	const words = winAnsi(text).split(/\s+/);
	const lines: string[] = [];
	let current = "";
	for (const word of words) {
		const next = current ? `${current} ${word}` : word;
		if (font.widthOfTextAtSize(next, size) > max && current) {
			lines.push(current);
			current = word;
		} else {
			current = next;
		}
	}
	if (current) lines.push(current);
	return lines;
}

export async function renderPdf(doc: ResumeDocument): Promise<Uint8Array> {
	const pdf = await PDFDocument.create();
	const times = doc.design.typography.face === "times";
	const regular = await pdf.embedFont(
		times ? StandardFonts.TimesRoman : StandardFonts.Helvetica,
	);
	const bold = await pdf.embedFont(
		times ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold,
	);
	const ink = rgb(0.09, 0.14, 0.16);
	const mute = rgb(0.28, 0.34, 0.36);
	const maxWidth = PAGE.width - MARGIN * 2;

	let page = pdf.addPage([PAGE.width, PAGE.height]);
	let y = PAGE.height - MARGIN;

	const ensure = (need: number) => {
		if (y - need < MARGIN) {
			page = pdf.addPage([PAGE.width, PAGE.height]);
			y = PAGE.height - MARGIN;
		}
	};

	const write = (
		text: string,
		opts: {
			font?: typeof regular;
			size?: number;
			color?: typeof ink;
			gap?: number;
		} = {},
	) => {
		const font = opts.font ?? regular;
		const size = opts.size ?? BODY;
		const color = opts.color ?? ink;
		for (const line of wrap(winAnsi(text), font, size, maxWidth)) {
			ensure(size + 2);
			page.drawText(line, { x: MARGIN, y: y - size, size, font, color });
			y -= opts.gap ?? LEADING;
		}
	};

	const heading = (label: string) => {
		y -= 10;
		write(label.toUpperCase(), { font: bold, size: 10, gap: 6 });
		page.drawLine({
			start: { x: MARGIN, y },
			end: { x: PAGE.width - MARGIN, y },
			thickness: 0.6,
			color: mute,
		});
		y -= 12;
	};

	write(doc.contact.fullName, { font: bold, size: 18, gap: 20 });
	write(doc.headline, { size: 11, color: mute, gap: 16 });
	const contact = contactLine(doc);
	if (contact) write(contact, { size: 9, color: mute, gap: 16 });
	if (doc.summary) write(doc.summary, { size: 10, gap: 16 });

	if (doc.experience.length > 0) {
		heading("Experience");
		for (const role of doc.experience) {
			ensure(40);
			write(`${role.title}, ${role.employer}`, {
				font: bold,
				size: 11,
				gap: 13,
			});
			const meta = [
				formatYearMonthRange(role.startDate, role.endDate),
				role.location,
			]
				.filter(Boolean)
				.join(" | ");
			write(meta, { size: 9, color: mute, gap: 12 });
			for (const bullet of role.bullets) {
				const lines = wrap(`-  ${bullet.text}`, regular, BODY, maxWidth);
				for (const line of lines) {
					ensure(LEADING);
					page.drawText(line, {
						x: MARGIN,
						y: y - BODY,
						size: BODY,
						font: regular,
						color: ink,
					});
					y -= LEADING;
				}
			}
			if (role.skillsUsed.length > 0) {
				write(`Skills used: ${role.skillsUsed.join(", ")}`, {
					size: 9,
					color: mute,
					gap: 12,
				});
			}
			y -= 8;
		}
	}

	if (doc.education.length > 0) {
		heading("Education");
		for (const item of doc.education) {
			write(
				[item.degree, item.field, item.institution].filter(Boolean).join(", "),
				{ font: bold, size: 11, gap: 12 },
			);
			if (item.startDate || item.endDate) {
				write(
					formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
					{
						size: 9,
						color: mute,
						gap: 12,
					},
				);
			}
		}
	}

	if (doc.certifications.length > 0) {
		heading("Certifications");
		for (const item of doc.certifications) {
			const line = [item.name, item.issuer, item.date]
				.filter(Boolean)
				.join(", ");
			write(line, { size: 11, gap: 12 });
		}
	}

	if (doc.skills.length > 0) {
		heading("Skills");
		write(doc.skills.join(", "), { size: 10, gap: 12 });
	}

	const bytes = await pdf.save();
	return Uint8Array.from(bytes);
}
