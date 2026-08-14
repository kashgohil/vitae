import {
	BorderStyle,
	Document,
	HeadingLevel,
	Packer,
	PageBreak,
	Paragraph,
	ShadingType,
	Table,
	TableCell,
	TableRow,
	TextRun,
	WidthType,
} from "docx";

import type { ResumeDocument, SectionId } from "#/shared";
import { resolveDocxFont } from "#/shared/faces";
import { BUNDLED_METRICS } from "#/shared/metrics";
import { paginate } from "#/shared/paginate";
import { contactLine, formatYearMonthRange } from "#/shared/plain-text";
import { forcesDocxPageBreaks, TEMPLATE_REGISTRY } from "#/shared/templates";

type DocxFont =
	| string
	| { ascii: string; hAnsi: string; cs?: string; eastAsia?: string };

function fontFor(doc: ResumeDocument): DocxFont {
	const choice = resolveDocxFont(doc.design.typography);
	if (choice.fallback) {
		return {
			ascii: choice.primary,
			hAnsi: choice.primary,
			cs: choice.fallback,
			eastAsia: choice.fallback,
		};
	}
	return choice.primary;
}

const noBorder = { style: BorderStyle.NONE, size: 0, color: "auto" };
const noBorders = {
	top: noBorder,
	bottom: noBorder,
	left: noBorder,
	right: noBorder,
};

function runs(
	text: string,
	opts: { bold?: boolean; size?: number; font: DocxFont; color?: string },
) {
	return [
		new TextRun({
			text,
			bold: opts.bold,
			size: opts.size ?? 20,
			font: opts.font,
			color: opts.color,
		}),
	];
}

function pageSize(paperSize: ResumeDocument["design"]["paperSize"]) {
	if (paperSize === "a4") {
		return { width: 11906, height: 16838 };
	}
	return { width: 12240, height: 15840 };
}

function visibleSections(doc: ResumeDocument): SectionId[] {
	return doc.design.sections.length
		? doc.design.sections
		: ["summary", "experience", "education", "certifications", "skills"];
}

function heading(
	label: string,
	font: DocxFont,
	rule: "none" | "underline" | "full",
	caps: boolean,
): Paragraph {
	const text = caps ? label.toUpperCase() : label;
	return new Paragraph({
		heading: HeadingLevel.HEADING_2,
		children: runs(text, { bold: true, size: 20, font }),
		border:
			rule === "none"
				? undefined
				: {
						bottom: {
							color: "416166",
							space: 4,
							style: BorderStyle.SINGLE,
							size: rule === "full" ? 8 : 6,
						},
					},
		spacing: { before: 200, after: 120 },
	});
}

function roleParagraphs(
	doc: ResumeDocument,
	role: ResumeDocument["experience"][number],
	font: DocxFont,
): Paragraph[] {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	const date = [
		formatYearMonthRange(role.startDate, role.endDate),
		role.location,
	]
		.filter(Boolean)
		.join(" | ");
	if (spec.id === "skills-first") {
		return [
			new Paragraph({
				children: runs(
					[`${role.title}, ${role.employer}`, date]
						.filter(Boolean)
						.join("  |  "),
					{ bold: true, size: 22, font },
				),
				spacing: { after: 80 },
			}),
		];
	}
	const out: Paragraph[] = [
		new Paragraph({
			children: runs(`${role.title}, ${role.employer}`, {
				bold: true,
				size: 22,
				font,
			}),
			spacing: { after: spec.dates === "right" ? 0 : 40 },
		}),
	];
	if (date) {
		out.push(
			new Paragraph({
				children: runs(date, { size: 18, font }),
				spacing: { after: 80 },
			}),
		);
	}
	for (const bullet of role.bullets) {
		out.push(
			new Paragraph({
				children: runs(bullet.text, { size: 20, font }),
				bullet: { level: 0 },
				spacing: { after: 60 },
			}),
		);
	}
	if (role.skillsUsed.length > 0) {
		out.push(
			new Paragraph({
				children: runs(`Skills used: ${role.skillsUsed.join(", ")}`, {
					size: 18,
					font,
				}),
				spacing: { after: 160 },
			}),
		);
	}
	return out;
}

function skillsParagraphs(doc: ResumeDocument, font: DocxFont): Paragraph[] {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	if (
		spec.id === "skills-first" &&
		doc.skillGroups &&
		doc.skillGroups.length > 0
	) {
		return doc.skillGroups.map(
			(group) =>
				new Paragraph({
					children: runs(
						`${group.group ? `${group.group[0]?.toUpperCase()}${group.group.slice(1)}: ` : ""}${group.items.join(", ")}`,
						{ size: 20, font },
					),
					spacing: { after: 80 },
				}),
		);
	}
	return [
		new Paragraph({
			children: runs(doc.skills.join(", "), { size: 20, font }),
		}),
	];
}

function sectionParagraphs(
	doc: ResumeDocument,
	section: SectionId,
	font: DocxFont,
): Paragraph[] {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	const caps = doc.design.typography.headingCase === "caps";
	if (section === "summary") {
		if (!doc.summary) return [];
		return [
			new Paragraph({
				children: runs(doc.summary, { size: 20, font }),
				spacing: { after: 240 },
			}),
		];
	}
	if (section === "experience") {
		if (doc.experience.length === 0) return [];
		return [
			heading("Experience", font, spec.rule, caps),
			...doc.experience.flatMap((role) => roleParagraphs(doc, role, font)),
		];
	}
	if (section === "education") {
		if (doc.education.length === 0) return [];
		const out: Paragraph[] = [heading("Education", font, spec.rule, caps)];
		for (const item of doc.education) {
			out.push(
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
				out.push(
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
		return out;
	}
	if (section === "certifications") {
		if (doc.certifications.length === 0) return [];
		return [
			heading("Certifications", font, spec.rule, caps),
			...doc.certifications.map(
				(item) =>
					new Paragraph({
						children: runs(
							[item.name, item.issuer, item.date].filter(Boolean).join(", "),
							{ size: 20, font },
						),
						spacing: { after: 80 },
					}),
			),
		];
	}
	if (section === "skills" && doc.skills.length > 0) {
		return [
			heading("Skills", font, spec.rule, caps),
			...skillsParagraphs(doc, font),
		];
	}
	return [];
}

function headerParagraphs(doc: ResumeDocument, font: DocxFont): Paragraph[] {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	const contact = contactLine(doc);
	const shade =
		spec.header === "banner"
			? { type: ShadingType.CLEAR, fill: "D6D3CA" }
			: undefined;
	const after = spec.header === "inline" ? 80 : 80;
	const name = new Paragraph({
		children: runs(doc.contact.fullName, { bold: true, size: 32, font }),
		spacing: { after },
		shading: shade,
	});
	const out: Paragraph[] = [name];
	if (spec.header === "inline") {
		if (contact) {
			out.push(
				new Paragraph({
					children: runs(contact, { size: 18, font }),
					spacing: { after: 80 },
					shading: shade,
				}),
			);
		}
		if (doc.headline) {
			out.push(
				new Paragraph({
					children: runs(doc.headline, { size: 22, font }),
					spacing: { after: 200 },
				}),
			);
		}
		return out;
	}
	if (doc.headline) {
		out.push(
			new Paragraph({
				children: runs(doc.headline, { size: 22, font }),
				spacing: { after: 80 },
				shading: shade,
			}),
		);
	}
	if (contact) {
		out.push(
			new Paragraph({
				children: runs(contact, { size: 18, font }),
				spacing: { after: doc.summary ? 80 : 240 },
				shading: shade,
			}),
		);
	}
	return out;
}

function semanticChildren(
	doc: ResumeDocument,
	font: DocxFont,
): Array<Paragraph | Table> {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	const sections = visibleSections(doc);
	const sideIds = new Set(spec.sidebar?.sections ?? []);
	const header = headerParagraphs(doc, font);
	const main = sections
		.filter((id) => !sideIds.has(id))
		.flatMap((section) => sectionParagraphs(doc, section, font));
	if (!spec.sidebar) return [...header, ...main];
	const side = (spec.sidebar.sections ?? [])
		.filter((id) => sections.includes(id))
		.flatMap((section) => sectionParagraphs(doc, section, font));
	const table = new Table({
		width: { size: 100, type: WidthType.PERCENTAGE },
		columnWidths: [6600, 3400],
		rows: [
			new TableRow({
				children: [
					new TableCell({
						borders: noBorders,
						width: { size: 66, type: WidthType.PERCENTAGE },
						children: main.length > 0 ? main : [new Paragraph({})],
					}),
					new TableCell({
						borders: noBorders,
						width: { size: 34, type: WidthType.PERCENTAGE },
						children: side.length > 0 ? side : [new Paragraph({})],
					}),
				],
			}),
		],
	});
	return [...header, table];
}

function blockChildren(doc: ResumeDocument, font: DocxFont): Paragraph[] {
	const result = paginate(doc, doc.design, BUNDLED_METRICS);
	const children: Paragraph[] = [];
	for (const [index, page] of result.pages.entries()) {
		if (index > 0) {
			children.push(new Paragraph({ children: [new PageBreak()] }));
		}
		for (const block of page.blocks) {
			if (block.kind === "rect") continue;
			if (block.kind === "rule") {
				children.push(
					new Paragraph({
						border: {
							bottom: {
								color: "416166",
								space: 1,
								style: BorderStyle.SINGLE,
								size: 6,
							},
						},
						spacing: { after: 40 },
					}),
				);
				continue;
			}
			if (!block.text) continue;
			children.push(
				new Paragraph({
					children: runs(block.text, {
						bold: block.weight === 600,
						size: Math.round(block.sizePt * 2),
						font,
						color: block.color === "mute" ? "5C626B" : "17191C",
					}),
					spacing: { after: 20 },
				}),
			);
		}
	}
	return children;
}

export async function renderDocx(doc: ResumeDocument): Promise<Uint8Array> {
	const font = fontFor(doc);
	const children = forcesDocxPageBreaks(doc.design.typography.face)
		? blockChildren(doc, font)
		: semanticChildren(doc, font);

	const document = new Document({
		sections: [
			{
				properties: {
					page: {
						size: pageSize(doc.design.paperSize),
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
