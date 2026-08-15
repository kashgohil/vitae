import {
	AlignmentType,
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
	TabStopType,
	TextRun,
	WidthType,
} from "docx";

import type { ResumeDocument, SectionId } from "#/shared";
import { resolveDocxFont } from "#/shared/faces";
import { BUNDLED_METRICS } from "#/shared/metrics";
import {
	type Block,
	PAGE_GEOMETRY,
	PAGE_MARGIN,
	PAGE_MARGIN_Y,
	paginate,
} from "#/shared/paginate";
import {
	contactLine,
	formatYearMonthRange,
	roleHeading,
} from "#/shared/plain-text";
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

/** The measure the page is set to, in points: the frame the preview drew. */
function contentWidthOf(doc: ResumeDocument): number {
	return PAGE_GEOMETRY[doc.design.paperSize].width - PAGE_MARGIN * 2;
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
		: [
				"summary",
				"experience",
				"projects",
				"education",
				"certifications",
				"skills",
			];
}

function heading(
	label: string,
	font: DocxFont,
	rule: "none" | "underline" | "full",
	caps: boolean,
	smallCaps = false,
): Paragraph {
	// Word has real small capitals: the label keeps its casing and Word sets it.
	const text = caps && !smallCaps ? label.toUpperCase() : label;
	return new Paragraph({
		heading: HeadingLevel.HEADING_2,
		children: [
			new TextRun({
				text,
				bold: true,
				smallCaps: smallCaps && caps,
				size: smallCaps && caps ? 25 : 20,
				font,
			}),
		],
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
	const contentWidth = contentWidthOf(doc);
	const date = [
		formatYearMonthRange(role.startDate, role.endDate),
		role.location,
	]
		.filter(Boolean)
		.join(" | ");
	if (spec.entry === "condensed") {
		return [
			new Paragraph({
				children: runs(
					[roleHeading(role), date].filter(Boolean).join("  |  "),
					{ bold: true, size: 22, font },
				),
				spacing: { after: 80 },
			}),
		];
	}
	if (spec.entry === "split") {
		const out: Paragraph[] = [
			new Paragraph({
				children: [
					new TextRun({ text: role.title, bold: true, size: 22, font }),
					new TextRun({ text: "\t" }),
					new TextRun({
						text: formatYearMonthRange(role.startDate, role.endDate),
						size: 20,
						font,
					}),
				],
				tabStops: [{ type: TabStopType.RIGHT, position: twips(contentWidth) }],
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: [
							[role.employer, role.location].filter(Boolean).join(", "),
							role.descriptor,
						]
							.filter(Boolean)
							.join(" - "),
						italics: true,
						size: 20,
						font,
					}),
				],
				spacing: { after: 60 },
			}),
		];
		out.push(...bulletParagraphs(role, font));
		return out;
	}
	const out: Paragraph[] = [
		new Paragraph({
			children: runs(roleHeading(role), {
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
	out.push(...bulletParagraphs(role, font));
	return out;
}

function bulletParagraphs(
	role: ResumeDocument["experience"][number],
	font: DocxFont,
): Paragraph[] {
	const out: Paragraph[] = role.bullets.map(
		(bullet) =>
			new Paragraph({
				children: runs(bullet.text, { size: 20, font }),
				bullet: { level: 0 },
				spacing: { after: 60 },
			}),
	);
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
		spec.skills === "grouped" &&
		doc.skillGroups &&
		doc.skillGroups.length > 0
	) {
		return doc.skillGroups.map(
			(group) =>
				new Paragraph({
					children: [
						...(group.group
							? [
									new TextRun({
										text: `${group.group[0]?.toUpperCase()}${group.group.slice(1)}: `,
										bold: true,
										size: 20,
										font,
									}),
								]
							: []),
						new TextRun({ text: group.items.join(", "), size: 20, font }),
					],
					bullet: { level: 0 },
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
			heading(
				"Experience",
				font,
				spec.rule,
				caps,
				spec.heading === "small-caps",
			),
			...doc.experience.flatMap((role) => roleParagraphs(doc, role, font)),
		];
	}
	if (section === "projects") {
		if (doc.projects.length === 0) return [];
		const out: Paragraph[] = [
			heading("Projects", font, spec.rule, caps, spec.heading === "small-caps"),
		];
		for (const item of doc.projects) {
			const lines = [
				{ text: item.name, bold: true, size: 22 },
				item.startDate || item.endDate
					? {
							text: formatYearMonthRange(
								item.startDate ?? "",
								item.endDate ?? null,
							),
							size: 18,
						}
					: null,
				item.description?.trim()
					? { text: item.description.trim(), size: 20 }
					: null,
				item.url ? { text: item.url, size: 18 } : null,
			].filter(Boolean) as Array<{
				text: string;
				bold?: boolean;
				size: number;
			}>;
			for (const [index, line] of lines.entries()) {
				out.push(
					new Paragraph({
						children: runs(line.text, {
							bold: line.bold,
							size: line.size,
							font,
						}),
						spacing: index === lines.length - 1 ? { after: 80 } : undefined,
					}),
				);
			}
		}
		return out;
	}
	if (section === "publications") {
		if (doc.publications.length === 0) return [];
		const out: Paragraph[] = [
			heading(
				"Publications",
				font,
				spec.rule,
				caps,
				spec.heading === "small-caps",
			),
		];
		for (const item of doc.publications) {
			const children = [
				new TextRun({
					text: `${item.title.trim().replace(/\.$/, "")}.`,
					bold: true,
					size: 20,
					font,
				}),
			];
			if (item.venue?.trim()) {
				children.push(new TextRun({ text: " In ", size: 20, font }));
				children.push(
					new TextRun({
						text: `${item.venue.trim()}${item.detail?.trim() ? "," : "."}`,
						italics: true,
						size: 20,
						font,
					}),
				);
			}
			if (item.detail?.trim()) {
				children.push(
					new TextRun({
						text: ` ${item.detail.trim().replace(/\.$/, "")}.`,
						size: 20,
						font,
					}),
				);
			}
			out.push(new Paragraph({ children, spacing: { after: 80 } }));
		}
		return out;
	}
	if (section === "education") {
		if (doc.education.length === 0) return [];
		const out: Paragraph[] = [
			heading(
				"Education",
				font,
				spec.rule,
				caps,
				spec.heading === "small-caps",
			),
		];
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
			heading(
				"Certifications",
				font,
				spec.rule,
				caps,
				spec.heading === "small-caps",
			),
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
			heading("Skills", font, spec.rule, caps, spec.heading === "small-caps"),
			...skillsParagraphs(doc, font),
		];
	}
	return [];
}

function headerParagraphs(doc: ResumeDocument, font: DocxFont): Paragraph[] {
	const spec = TEMPLATE_REGISTRY[doc.design.template];
	const contact = contactLine(doc, { links: "domain" });
	const shade =
		spec.header === "banner"
			? { type: ShadingType.CLEAR, fill: "D6D3CA" }
			: undefined;
	const after = spec.header === "inline" ? 80 : 80;
	const centered = spec.header === "centered";
	const align = centered ? AlignmentType.CENTER : undefined;
	const name = new Paragraph({
		children: runs(doc.contact.fullName, {
			bold: true,
			size: centered ? 44 : 32,
			font,
		}),
		alignment: align,
		spacing: { after },
		shading: shade,
	});
	const out: Paragraph[] = [name];
	if (centered) {
		if (doc.headline) {
			out.push(
				new Paragraph({
					children: runs(doc.headline, { size: 24, font }),
					alignment: align,
					spacing: { after: 80 },
				}),
			);
		}
		if (contact) {
			out.push(
				new Paragraph({
					children: runs(contact, { size: 20, font }),
					alignment: align,
					spacing: { after: 200 },
				}),
			);
		}
		return out;
	}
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

/**
 * Word reflows, so a row of runs the engine placed side by side -- a title and
 * its date, a marker and the line it marks -- has to arrive as one paragraph or
 * it arrives as two lines. Runs sharing a baseline are one row.
 */
function rowsOf(blocks: Block[]): Block[][] {
	const rows: Block[][] = [];
	let current: Block[] = [];
	for (const block of blocks) {
		const first = current[0];
		if (first && block.y === first.y) {
			current.push(block);
			continue;
		}
		if (current.length > 0) rows.push(current);
		current = [block];
	}
	if (current.length > 0) rows.push(current);
	return rows.map((row) => [...row].sort((a, b) => a.x - b.x));
}

function textRun(block: Block, font: DocxFont): TextRun {
	return new TextRun({
		text: block.text ?? "",
		bold: block.weight === 600,
		italics: block.italic,
		smallCaps: block.smallCaps,
		size: Math.round(block.sizePt * 2),
		font,
		color:
			block.color === "mute"
				? "5C626B"
				: block.color === "link"
					? "0000FF"
					: "17191C",
	});
}

function rowParagraph(
	row: Block[],
	font: DocxFont,
	contentWidth: number,
): Paragraph | null {
	const lead = row[0];
	if (!lead) return null;
	const marker = lead.kind === "bullet" ? lead : null;
	const body = marker ? row.slice(1) : row;
	const text = body[0];
	if (!text) return null;

	/* The engine drew the marker in the indent and every line of its text past
	   it. Word gets the same shape as a hanging indent and a tab. A centred run
	   is not indented at all -- its x is where the measuring left it. */
	const centered = lead.align === "center";
	const left = centered ? 0 : Math.max(0, text.x - PAGE_MARGIN);
	const hanging = marker ? Math.max(0, text.x - marker.x) : 0;
	const children: TextRun[] = [];
	if (marker) {
		children.push(textRun(marker, font), new TextRun({ text: "\t" }));
	}
	for (const [index, block] of body.entries()) {
		const previous = body[index - 1];
		// A run the engine pushed to the far edge of the measure is a right tab.
		if (previous && block.x + block.width >= PAGE_MARGIN + contentWidth - 1) {
			children.push(new TextRun({ text: "\t" }));
		} else if (previous) {
			children.push(new TextRun({ text: " " }));
		}
		children.push(textRun(block, font));
	}
	return new Paragraph({
		children,
		alignment: centered
			? AlignmentType.CENTER
			: lead.justify
				? AlignmentType.BOTH
				: undefined,
		indent:
			left > 0 ? { left: twips(left), hanging: twips(hanging) } : undefined,
		tabStops: [
			...(hanging > 0
				? [{ type: TabStopType.LEFT, position: twips(left) }]
				: []),
			{ type: TabStopType.RIGHT, position: twips(contentWidth) },
		],
		spacing: { after: 20 },
	});
}

function blockChildren(doc: ResumeDocument, font: DocxFont): Paragraph[] {
	const result = paginate(doc, doc.design, BUNDLED_METRICS);
	const contentWidth =
		PAGE_GEOMETRY[doc.design.paperSize].width - PAGE_MARGIN * 2;
	const children: Paragraph[] = [];
	for (const [index, page] of result.pages.entries()) {
		if (index > 0) {
			children.push(new Paragraph({ children: [new PageBreak()] }));
		}
		for (const row of rowsOf(page.blocks)) {
			const lead = row[0];
			if (!lead || lead.kind === "rect") continue;
			if (lead.kind === "rule") {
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
			const paragraph = rowParagraph(
				row.filter((block) => block.text),
				font,
				contentWidth,
			);
			if (paragraph) children.push(paragraph);
		}
	}
	return children;
}

/** Word measures margins in twips: twenty to the point. */
const twips = (pt: number) => Math.round(pt * 20);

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
						// The same frame the preview drew, or the file it promised is a
						// different document.
						margin: {
							top: twips(PAGE_MARGIN_Y),
							bottom: twips(PAGE_MARGIN_Y),
							left: twips(PAGE_MARGIN),
							right: twips(PAGE_MARGIN),
						},
					},
				},
				children,
			},
		],
	});

	const buffer = await Packer.toBuffer(document);
	return new Uint8Array(buffer);
}
