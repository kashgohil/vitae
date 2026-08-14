import {
	BorderStyle,
	Document,
	HeadingLevel,
	Packer,
	Paragraph,
	TextRun,
} from "docx";

import type { ResumeDocument } from "#/shared";
import { contactLine, formatYearMonthRange } from "#/shared/plain-text";

const serif = "Times New Roman";
const sans = "Calibri";

function runs(
	text: string,
	opts: { bold?: boolean; size?: number; font: string },
) {
	return [
		new TextRun({
			text,
			bold: opts.bold,
			size: (opts.size ?? 20) * 1,
			font: opts.font,
		}),
	];
}

export async function renderDocx(doc: ResumeDocument): Promise<Uint8Array> {
	const font = doc.design.typography.face === "times" ? serif : sans;
	const children: Paragraph[] = [
		new Paragraph({
			children: runs(doc.contact.fullName, { bold: true, size: 32, font }),
			spacing: { after: 80 },
		}),
		new Paragraph({
			children: runs(doc.headline, { size: 22, font }),
			spacing: { after: 80 },
		}),
		new Paragraph({
			children: runs(contactLine(doc), { size: 18, font }),
			spacing: { after: doc.summary ? 80 : 240 },
		}),
	];
	if (doc.summary) {
		children.push(
			new Paragraph({
				children: runs(doc.summary, { size: 20, font }),
				spacing: { after: 240 },
			}),
		);
	}

	const heading = (label: string) => {
		children.push(
			new Paragraph({
				text: label.toUpperCase(),
				heading: HeadingLevel.HEADING_2,
				border: {
					bottom: {
						color: "416166",
						space: 4,
						style: BorderStyle.SINGLE,
						size: 6,
					},
				},
				spacing: { before: 200, after: 120 },
			}),
		);
	};

	if (doc.experience.length > 0) {
		heading("Experience");
		for (const role of doc.experience) {
			children.push(
				new Paragraph({
					children: runs(`${role.title}, ${role.employer}`, {
						bold: true,
						size: 22,
						font,
					}),
					spacing: { after: 40 },
				}),
				new Paragraph({
					children: runs(
						[formatYearMonthRange(role.startDate, role.endDate), role.location]
							.filter(Boolean)
							.join(" | "),
						{ size: 18, font },
					),
					spacing: { after: 80 },
				}),
			);
			for (const bullet of role.bullets) {
				children.push(
					new Paragraph({
						text: bullet.text,
						bullet: { level: 0 },
						spacing: { after: 60 },
					}),
				);
			}
			if (role.skillsUsed.length > 0) {
				children.push(
					new Paragraph({
						children: runs(`Skills used: ${role.skillsUsed.join(", ")}`, {
							size: 18,
							font,
						}),
						spacing: { after: 160 },
					}),
				);
			}
		}
	}

	if (doc.education.length > 0) {
		heading("Education");
		for (const item of doc.education) {
			children.push(
				new Paragraph({
					children: runs(
						[item.degree, item.field, item.institution]
							.filter(Boolean)
							.join(", "),
						{ bold: true, size: 22, font },
					),
				}),
			);
			if (item.startDate || item.endDate) {
				children.push(
					new Paragraph({
						children: runs(
							formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
							{ size: 18, font },
						),
						spacing: { after: 80 },
					}),
				);
			}
		}
	}

	if (doc.certifications.length > 0) {
		heading("Certifications");
		for (const item of doc.certifications) {
			children.push(
				new Paragraph({
					children: runs(
						[item.name, item.issuer, item.date].filter(Boolean).join(", "),
						{ size: 20, font },
					),
					spacing: { after: 80 },
				}),
			);
		}
	}

	if (doc.skills.length > 0) {
		heading("Skills");
		children.push(
			new Paragraph({
				children: runs(doc.skills.join(", "), { size: 20, font }),
			}),
		);
	}

	const document = new Document({
		sections: [
			{
				properties: {
					page: {
						margin: { top: 720, bottom: 720, left: 720, right: 720 },
					},
				},
				children,
			},
		],
	});

	const buffer = await Packer.toBuffer(document);
	return new Uint8Array(buffer);
}
