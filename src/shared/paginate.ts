import {
	type FaceMetrics,
	type FacePair,
	facePair,
	type MetricsTable,
} from "./metrics";
import { contactLine, formatYearMonthRange } from "./plain-text";
import type { ResumeDesign } from "./schema/design";
import type { ResumeDocument, ResumeRoleBlock } from "./schema/document";
import type { SectionId, TemplateSpec } from "./schema/template";
import type { ResumeFace } from "./schema/typography";
import {
	clampTypographySize,
	DENSITY_SCALE,
	TEMPLATE_REGISTRY,
} from "./templates";

export const PAGE_GEOMETRY = {
	letter: { width: 612, height: 792 },
	a4: { width: 595.28, height: 841.89 },
} as const;

export const PAGE_MARGIN = 54;

export const LEADING_RATIO = {
	tight: 1.15,
	normal: 1.3,
	open: 1.45,
} as const;

export type BlockColor = "ink" | "mute" | "band";

export type Block = {
	page: number;
	x: number;
	y: number;
	width: number;
	height: number;
	kind: "text" | "rule" | "bullet" | "rect";
	text?: string;
	face: ResumeFace;
	sizePt: number;
	weight: 400 | 600;
	color: BlockColor;
	sourceId?: string;
};

export type Page = { index: number; blocks: Block[] };

export type FitStatus = "fits" | "tight" | "spills" | "stranded";

export type PaginateResult = {
	pages: Page[];
	fit: {
		status: FitStatus;
		slackMm: number;
		overflowLines: number;
		culprits: string[];
	};
};

export type ColumnBox = { x: number; width: number };

export type ColumnGeometry = {
	geom: { width: number; height: number };
	contentWidth: number;
	main: ColumnBox;
	side: ColumnBox | null;
};

type Run = {
	kind: "text" | "bullet" | "rule" | "gap" | "rect";
	text?: string;
	sizePt: number;
	weight: 400 | 600;
	color: BlockColor;
	gap: number;
	sourceId?: string;
	face: ResumeFace;
	offsetX?: number;
	width?: number;
	height?: number;
	advance?: boolean;
};

type RoleParts = {
	roleId: string;
	employer: string;
	header: Run[];
	bullets: Run[][];
	tail: Run[];
};

type Cluster =
	| { kind: "atomic"; runs: Run[]; keepWithNext?: boolean }
	| { kind: "flow"; runs: Run[]; keepWithNext?: boolean }
	| { kind: "role"; role: RoleParts; keepWithNext?: boolean };

type Cursor = {
	page: number;
	x: number;
	width: number;
	y: number;
};

type Engine = {
	geom: { width: number; height: number };
	margin: number;
	maxWidth: number;
	face: ResumeFace;
	pair: FacePair;
	size: number;
	k: number;
	leading: number;
	density: number;
	headingCase: ResumeDesign["typography"]["headingCase"];
	continueRoles: boolean;
	printPageNumbers: boolean;
	spec: TemplateSpec;
	condenseRoles: boolean;
};

function ptToMm(pt: number): number {
	return (pt * 25.4) / 72;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}

function space(engine: Engine, value: number): number {
	return value * engine.density;
}

export function columnGeometry(
	paperSize: ResumeDesign["paperSize"],
	spec: TemplateSpec,
): ColumnGeometry {
	const geom = PAGE_GEOMETRY[paperSize];
	const contentWidth = geom.width - PAGE_MARGIN * 2;
	if (spec.columns === 2 && spec.sidebar) {
		const gutter = 16;
		const sideWidth = (contentWidth * spec.sidebar.widthPct) / 100;
		const mainWidth = contentWidth - sideWidth - gutter;
		if (spec.sidebar.side === "left") {
			return {
				geom,
				contentWidth,
				side: { x: PAGE_MARGIN, width: sideWidth },
				main: { x: PAGE_MARGIN + sideWidth + gutter, width: mainWidth },
			};
		}
		return {
			geom,
			contentWidth,
			main: { x: PAGE_MARGIN, width: mainWidth },
			side: { x: PAGE_MARGIN + mainWidth + gutter, width: sideWidth },
		};
	}
	return {
		geom,
		contentWidth,
		main: { x: PAGE_MARGIN, width: contentWidth },
		side: null,
	};
}

export function toWinAnsi(text: string): string {
	let out = "";
	for (const char of text) {
		switch (char) {
			case "•":
			case "–":
			case "—":
				out += "-";
				break;
			case "’":
			case "‘":
				out += "'";
				break;
			case "“":
			case "”":
				out += '"';
				break;
			case "·":
				out += "|";
				break;
			default: {
				const cp = char.codePointAt(0) ?? 0;
				out += cp > 255 ? "?" : char;
			}
		}
	}
	return out;
}

export function widthOfText(
	text: string,
	metrics: FaceMetrics,
	sizePt: number,
): number {
	let units = 0;
	for (const char of text) {
		const cp = char.codePointAt(0);
		if (cp === undefined) continue;
		units += metrics.widths[String(cp)] ?? metrics.fallbackWidth;
	}
	return (units / metrics.unitsPerEm) * sizePt;
}

export function wrapText(
	text: string,
	metrics: FaceMetrics,
	sizePt: number,
	maxWidth: number,
): string[] {
	const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const lines: string[] = [];
	let current = "";
	for (const word of words) {
		const next = current ? `${current} ${word}` : word;
		if (widthOfText(next, metrics, sizePt) > maxWidth && current) {
			lines.push(current);
			current = word;
		} else {
			current = next;
		}
	}
	if (current) lines.push(current);
	return lines;
}

function sumGaps(runs: Run[]): number {
	return runs.reduce((total, run) => {
		if (run.advance === false) return total;
		return total + run.gap;
	}, 0);
}

function lineCount(blocks: Block[]): number {
	return blocks.filter(
		(block) => block.kind !== "rule" && block.kind !== "rect",
	).length;
}

export function nextTighterLeading(
	leading: ResumeDesign["typography"]["leading"],
): ResumeDesign["typography"]["leading"] | null {
	if (leading === "open") return "normal";
	if (leading === "normal") return "tight";
	return null;
}

export function culpritLabel(doc: ResumeDocument, sourceId: string): string {
	if (sourceId === "summary") return "Summary";
	if (sourceId === "skills") return "Skills";
	if (sourceId === "contact") return "Contact";
	const role = doc.experience.find((item) => item.roleId === sourceId);
	if (role) return `${role.title}, ${role.employer}`;
	for (const item of doc.experience) {
		const bullet = item.bullets.find((entry) => entry.id === sourceId);
		if (bullet) {
			const clipped =
				bullet.text.length > 48 ? `${bullet.text.slice(0, 48)}…` : bullet.text;
			return clipped;
		}
	}
	const edu = doc.education.find((item) => item.id === sourceId);
	if (edu) {
		return (
			[edu.degree, edu.institution].filter(Boolean).join(", ") || "Education"
		);
	}
	const cert = doc.certifications.find((item) => item.id === sourceId);
	if (cert) return cert.name;
	return sourceId;
}

export function formatFitMessage(
	result: PaginateResult,
	maxPages: number | null,
): string {
	const { fit, pages } = result;
	if (fit.status === "fits") {
		const n = pages.length;
		const where = n === 1 ? "page one" : n === 2 ? "page two" : `page ${n}`;
		return `${Math.round(fit.slackMm)}mm of slack on ${where}`;
	}
	if (fit.status === "tight") {
		return "under 3mm — one edit from spilling";
	}
	if (fit.status === "spills") {
		const n = fit.overflowLines;
		const destPage = (maxPages ?? 1) + 1;
		const onto = destPage === 2 ? "a second page" : `page ${destPage}`;
		return `${n} ${n === 1 ? "line" : "lines"} onto ${onto}`;
	}
	const last = lineCount(pages.at(-1)?.blocks ?? []);
	return `final page holds ${last} ${last === 1 ? "line" : "lines"}`;
}

const LAYOUT_CHROME = new Set([
	"EXPERIENCE",
	"Experience",
	"EDUCATION",
	"Education",
	"CERTIFICATIONS",
	"Certifications",
	"SKILLS",
	"Skills",
	"SUMMARY",
	"Summary",
	"Technical",
	"Tools",
	"Methodologies",
	"Languages",
	"TECHNICAL",
	"TOOLS",
	"METHODOLOGIES",
	"LANGUAGES",
]);

export function isLayoutChrome(text: string): boolean {
	const trimmed = text.trim();
	if (!trimmed) return true;
	if (/^\d+$/.test(trimmed)) return true;
	if (/\(continued\)$/i.test(trimmed)) return true;
	if (LAYOUT_CHROME.has(trimmed)) return true;
	const grouped = trimmed.match(/^([A-Za-z]+):\s/);
	if (grouped && LAYOUT_CHROME.has(grouped[1] ?? "")) return false;
	return false;
}

function metricsFor(engine: Engine, weight: 400 | 600): FaceMetrics {
	return weight === 600 ? engine.pair.bold : engine.pair.regular;
}

/**
 * The renderer draws a run's baseline `sizePt` below its y, so a line has to
 * advance past its own size or the next run lands on top of it. Matches the
 * tightest leading, which keeps body copy untouched and only lifts the runs
 * whose spacing a dense template had squeezed under their own type.
 */
const MIN_ADVANCE = LEADING_RATIO.tight;

/** Where a section rule sits under its heading, as a share of the heading size. */
const RULE_DROP = 1.32;

function lineGap(sizePt: number, gap: number): number {
	return Math.max(gap, sizePt * MIN_ADVANCE);
}

function makeRun(
	engine: Engine,
	text: string,
	opts: {
		size: number;
		weight?: 400 | 600;
		color?: BlockColor;
		gap: number;
		kind?: "text" | "bullet";
		sourceId?: string;
		maxWidth?: number;
		offsetX?: number;
		width?: number;
		advance?: boolean;
	},
): Run[] {
	const weight = opts.weight ?? 400;
	const maxWidth = opts.maxWidth ?? engine.maxWidth;
	const lines = wrapText(text, metricsFor(engine, weight), opts.size, maxWidth);
	const gap = lineGap(opts.size, opts.gap);
	return lines.map((line) => ({
		kind: opts.kind ?? "text",
		text: line,
		sizePt: opts.size,
		weight,
		color: opts.color ?? "ink",
		gap,
		sourceId: opts.sourceId,
		face: engine.face,
		offsetX: opts.offsetX,
		width: opts.width ?? opts.maxWidth,
		advance: opts.advance,
	}));
}

function headingLabel(engine: Engine, label: string): string {
	return engine.headingCase === "caps" ? label.toUpperCase() : label;
}

function headingRuns(engine: Engine, label: string): Run[] {
	const title = headingLabel(engine, label);
	const size = 10 * engine.k;
	const width = widthOfText(title, metricsFor(engine, 600), size);
	const ruleWidth = engine.spec.rule === "full" ? engine.maxWidth : width;
	const runs: Run[] = [
		{
			kind: "gap",
			sizePt: 0,
			weight: 400,
			color: "ink",
			gap: space(engine, 10 * engine.k),
			face: engine.face,
		},
		// The rule lands where this run ends, so the label has to clear its own
		// descender first — density never squeezes the rule up into the type.
		...makeRun(engine, title, {
			size,
			weight: 600,
			gap:
				engine.spec.rule === "none"
					? space(engine, 8 * engine.k)
					: size * RULE_DROP,
		}),
	];
	if (engine.spec.rule !== "none") {
		runs.push({
			kind: "rule",
			sizePt: 0.6,
			weight: 400,
			color: "mute",
			gap: space(engine, 12 * engine.k),
			face: engine.face,
			width: ruleWidth,
		});
	}
	return runs;
}

function pairTitleAndDate(
	engine: Engine,
	title: string,
	date: string,
	opts: {
		titleSize: number;
		metaSize: number;
		sourceId: string;
		bold?: boolean;
	},
): Run[] {
	if (engine.spec.dates !== "right" || !date) {
		const runs = makeRun(engine, title, {
			size: opts.titleSize,
			weight: opts.bold === false ? 400 : 600,
			gap: space(engine, 13 * engine.k),
			sourceId: opts.sourceId,
		});
		if (date) {
			runs.push(
				...makeRun(engine, date, {
					size: opts.metaSize,
					color: "mute",
					gap: space(engine, 12 * engine.k),
					sourceId: opts.sourceId,
				}),
			);
		}
		return runs;
	}

	const dateWidth = widthOfText(date, metricsFor(engine, 400), opts.metaSize);
	const gutter = 8;
	const titleWidth = Math.max(40, engine.maxWidth - dateWidth - gutter);
	const titles = makeRun(engine, title, {
		size: opts.titleSize,
		weight: opts.bold === false ? 400 : 600,
		gap: space(engine, 13 * engine.k),
		sourceId: opts.sourceId,
		maxWidth: titleWidth,
		width: titleWidth,
	});
	const dateRun: Run = {
		kind: "text",
		text: date,
		sizePt: opts.metaSize,
		weight: 400,
		color: "mute",
		gap: 0,
		sourceId: opts.sourceId,
		face: engine.face,
		offsetX: engine.maxWidth - dateWidth,
		width: dateWidth,
		advance: false,
	};
	const tailGap = space(engine, 12 * engine.k);
	const first = titles[0];
	if (!first) {
		return [
			{ ...dateRun, advance: true, gap: lineGap(opts.metaSize, tailGap) },
		];
	}
	const rowGap = first.gap;
	first.advance = false;
	const rest = titles.slice(1);
	const last = rest.at(-1);
	if (last) last.gap = lineGap(opts.titleSize, tailGap);
	return [
		first,
		dateRun,
		{
			kind: "gap",
			sizePt: 0,
			weight: 400,
			color: "ink",
			gap: rest.length > 0 ? rowGap : lineGap(opts.titleSize, tailGap),
			face: engine.face,
		},
		...rest,
	];
}

function roleCluster(engine: Engine, role: ResumeRoleBlock): Cluster {
	const titleSize = 11 * engine.k;
	const metaSize = 9 * engine.k;
	const bodyGap = engine.size * engine.leading;
	const date = [
		formatYearMonthRange(role.startDate, role.endDate),
		role.location,
	]
		.filter(Boolean)
		.join(" | ");

	if (engine.condenseRoles) {
		const line = [`${role.title}, ${role.employer}`, date]
			.filter(Boolean)
			.join("  |  ");
		return {
			kind: "role",
			role: {
				roleId: role.roleId,
				employer: role.employer,
				header: makeRun(engine, line, {
					size: titleSize,
					weight: 600,
					gap: space(engine, 12 * engine.k),
					sourceId: role.roleId,
				}),
				bullets: [],
				tail: [],
			},
		};
	}

	const header = pairTitleAndDate(
		engine,
		`${role.title}, ${role.employer}`,
		date,
		{ titleSize, metaSize, sourceId: role.roleId },
	);
	const bullets = role.bullets.map((bullet) =>
		makeRun(engine, `-  ${bullet.text}`, {
			size: engine.size,
			gap: bodyGap,
			kind: "bullet",
			sourceId: bullet.id,
		}),
	);
	const tail: Run[] = [];
	if (role.skillsUsed.length > 0) {
		tail.push(
			...makeRun(engine, `Skills used: ${role.skillsUsed.join(", ")}`, {
				size: metaSize,
				color: "mute",
				gap: space(engine, 12 * engine.k),
				sourceId: role.roleId,
			}),
		);
	}
	tail.push({
		kind: "gap",
		sizePt: 0,
		weight: 400,
		color: "ink",
		gap: space(engine, 8 * engine.k),
		face: engine.face,
	});
	return {
		kind: "role",
		role: {
			roleId: role.roleId,
			employer: role.employer,
			header,
			bullets,
			tail,
		},
	};
}

function headerClusters(doc: ResumeDocument, engine: Engine): Cluster[] {
	const nameSize =
		engine.spec.header === "inline" ? 16 * engine.k : 18 * engine.k;
	const contact = contactLine(doc);
	const after = space(engine, 16 * engine.k);

	if (engine.spec.header === "inline") {
		const nameWidth = widthOfText(
			toWinAnsi(doc.contact.fullName),
			metricsFor(engine, 600),
			nameSize,
		);
		const contactWidth = contact
			? widthOfText(contact, metricsFor(engine, 400), 9 * engine.k)
			: 0;
		const fits = !contact || nameWidth + 10 + contactWidth <= engine.maxWidth;
		const header: Run[] = [];
		if (fits && contact) {
			const names = makeRun(engine, doc.contact.fullName, {
				size: nameSize,
				weight: 600,
				gap: after,
				sourceId: "contact",
				maxWidth: engine.maxWidth - contactWidth - 10,
				width: engine.maxWidth - contactWidth - 10,
			});
			const first = names[0];
			const rest = names.slice(1);
			if (first) first.advance = false;
			const lastRest = rest.at(-1);
			const nameTail = lineGap(
				nameSize,
				doc.headline ? space(engine, 12 * engine.k) : after,
			);
			if (lastRest) lastRest.gap = nameTail;
			header.push(
				...(first ? [first] : []),
				{
					kind: "text",
					text: contact,
					sizePt: 9 * engine.k,
					weight: 400,
					color: "mute",
					gap: 0,
					sourceId: "contact",
					face: engine.face,
					offsetX: engine.maxWidth - contactWidth,
					width: contactWidth,
					advance: false,
				},
				{
					kind: "gap",
					sizePt: 0,
					weight: 400,
					color: "ink",
					gap: lastRest ? (first?.gap ?? after) : nameTail,
					face: engine.face,
				},
				...rest,
			);
		} else {
			header.push(
				...makeRun(engine, doc.contact.fullName, {
					size: nameSize,
					weight: 600,
					gap: space(engine, 16 * engine.k),
					sourceId: "contact",
				}),
			);
			if (contact) {
				header.push(
					...makeRun(engine, contact, {
						size: 9 * engine.k,
						color: "mute",
						gap: after,
						sourceId: "contact",
					}),
				);
			}
		}
		if (doc.headline) {
			header.push(
				...makeRun(engine, doc.headline, {
					size: 11 * engine.k,
					color: "mute",
					gap: after,
					sourceId: "contact",
				}),
			);
		}
		return [{ kind: "atomic", runs: header }];
	}

	if (engine.spec.header === "banner") {
		const padX = 10 * engine.k;
		const padY = 8 * engine.k;
		const inner = Math.max(40, engine.maxWidth - padX * 2);
		const innerEngine = { ...engine, maxWidth: inner };
		const content: Run[] = [
			...makeRun(innerEngine, doc.contact.fullName, {
				size: nameSize,
				weight: 600,
				gap: space(engine, 16 * engine.k),
				sourceId: "contact",
				maxWidth: inner,
				width: inner,
				offsetX: padX,
			}),
		];
		if (doc.headline) {
			content.push(
				...makeRun(innerEngine, doc.headline, {
					size: 11 * engine.k,
					color: "mute",
					gap: space(engine, 14 * engine.k),
					sourceId: "contact",
					maxWidth: inner,
					width: inner,
					offsetX: padX,
				}),
			);
		}
		if (contact) {
			content.push(
				...makeRun(innerEngine, contact, {
					size: 9 * engine.k,
					color: "mute",
					gap: space(engine, 12 * engine.k),
					sourceId: "contact",
					maxWidth: inner,
					width: inner,
					offsetX: padX,
				}),
			);
		}
		const last = content.at(-1);
		if (last) last.gap = lineGap(last.sizePt, last.sizePt || 12);
		const bandHeight = padY + sumGaps(content) + padY;
		const runs: Run[] = [
			{
				kind: "rect",
				sizePt: 0,
				weight: 400,
				color: "band",
				gap: 0,
				face: engine.face,
				width: engine.maxWidth,
				height: bandHeight,
				advance: false,
			},
			{
				kind: "gap",
				sizePt: 0,
				weight: 400,
				color: "ink",
				gap: padY,
				face: engine.face,
			},
			...content,
			{
				kind: "gap",
				sizePt: 0,
				weight: 400,
				color: "ink",
				gap: padY + after,
				face: engine.face,
			},
		];
		return [{ kind: "atomic", runs }];
	}

	const header: Run[] = [
		...makeRun(engine, doc.contact.fullName, {
			size: nameSize,
			weight: 600,
			gap: space(engine, 20 * engine.k),
			sourceId: "contact",
		}),
	];
	if (doc.headline) {
		header.push(
			...makeRun(engine, doc.headline, {
				size: 11 * engine.k,
				color: "mute",
				gap: space(engine, 16 * engine.k),
				sourceId: "contact",
			}),
		);
	}
	if (contact) {
		header.push(
			...makeRun(engine, contact, {
				size: 9 * engine.k,
				color: "mute",
				gap: space(engine, 16 * engine.k),
				sourceId: "contact",
			}),
		);
	}
	return [{ kind: "atomic", runs: header }];
}

function skillGroupLabel(group: string): string {
	if (group === "technical") return "Technical";
	if (group === "tools") return "Tools";
	if (group === "methodologies") return "Methodologies";
	if (group === "languages") return "Languages";
	return group;
}

function sectionClusters(
	doc: ResumeDocument,
	engine: Engine,
	sections: SectionId[],
): Cluster[] {
	const clusters: Cluster[] = [];
	for (const section of sections) {
		if (section === "summary") {
			if (!doc.summary) continue;
			clusters.push({
				kind: "flow",
				runs: makeRun(engine, doc.summary, {
					size: engine.size,
					gap: engine.size * engine.leading,
					sourceId: "summary",
				}),
			});
			clusters.push({
				kind: "atomic",
				runs: [
					{
						kind: "gap",
						sizePt: 0,
						weight: 400,
						color: "ink",
						gap: space(engine, 16 * engine.k) - engine.size * engine.leading,
						face: engine.face,
					},
				],
			});
			continue;
		}
		if (section === "experience") {
			if (doc.experience.length === 0) continue;
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Experience"),
			});
			for (const role of doc.experience) {
				clusters.push(roleCluster(engine, role));
			}
			continue;
		}
		if (section === "education") {
			if (doc.education.length === 0) continue;
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Education"),
			});
			for (const item of doc.education) {
				const title = [item.degree, item.field, item.institution]
					.filter(Boolean)
					.join(", ");
				const date =
					item.startDate || item.endDate
						? formatYearMonthRange(item.startDate ?? "", item.endDate ?? null)
						: "";
				const eduRuns =
					engine.spec.dates === "right"
						? pairTitleAndDate(engine, title, date, {
								titleSize: 11 * engine.k,
								metaSize: 9 * engine.k,
								sourceId: item.id,
							})
						: [
								...makeRun(engine, title, {
									size: 11 * engine.k,
									weight: 600,
									gap: 12 * engine.k,
									sourceId: item.id,
								}),
								...(date
									? makeRun(engine, date, {
											size: 9 * engine.k,
											color: "mute",
											gap: 12 * engine.k,
											sourceId: item.id,
										})
									: []),
							];
				clusters.push({
					kind: "atomic",
					runs: eduRuns,
				});
			}
			continue;
		}
		if (section === "certifications") {
			if (doc.certifications.length === 0) continue;
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Certifications"),
			});
			for (const item of doc.certifications) {
				clusters.push({
					kind: "atomic",
					runs: makeRun(
						engine,
						[item.name, item.issuer, item.date].filter(Boolean).join(", "),
						{
							size: 11 * engine.k,
							gap: space(engine, 12 * engine.k),
							sourceId: item.id,
						},
					),
				});
			}
			continue;
		}
		if (section === "skills" && doc.skills.length > 0) {
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Skills"),
			});
			const grouped =
				engine.spec.id === "skills-first" &&
				doc.skillGroups &&
				doc.skillGroups.length > 0;
			if (grouped) {
				for (const group of doc.skillGroups ?? []) {
					const label = group.group ? `${skillGroupLabel(group.group)}: ` : "";
					clusters.push({
						kind: "flow",
						runs: makeRun(engine, `${label}${group.items.join(", ")}`, {
							size: engine.size,
							gap: space(engine, 12 * engine.k),
							sourceId: "skills",
						}),
					});
				}
			} else {
				clusters.push({
					kind: "flow",
					runs: makeRun(engine, doc.skills.join(", "), {
						size: engine.size,
						gap: space(engine, 12 * engine.k),
						sourceId: "skills",
					}),
				});
			}
		}
	}
	return clusters;
}

function visibleSections(doc: ResumeDocument): SectionId[] {
	return doc.design.sections.length
		? doc.design.sections
		: ["summary", "experience", "education", "certifications", "skills"];
}

function minHeight(cluster: Cluster): number {
	if (cluster.kind === "role") {
		const first = cluster.role.bullets[0] ?? [];
		const take = Math.min(2, cluster.role.bullets.length);
		let extra = sumGaps(first);
		for (let i = 1; i < take; i++) {
			extra += sumGaps(cluster.role.bullets[i] ?? []);
		}
		return sumGaps(cluster.role.header) + extra;
	}
	if (cluster.kind === "flow") {
		const first = cluster.runs[0];
		const second = cluster.runs[1];
		if (first && second) return first.gap + second.gap;
		return sumGaps(cluster.runs);
	}
	return sumGaps(cluster.runs);
}

function splitIndex(runs: Run[], spaceLeft: number): number {
	if (runs.length === 0) return 0;
	let used = 0;
	let fit = 0;
	for (const run of runs) {
		const step = run.advance === false ? 0 : run.gap;
		if (used + step > spaceLeft && run.advance !== false) break;
		used += step;
		fit += 1;
	}
	if (runs.length < 4) {
		return fit === runs.length ? fit : 0;
	}
	if (fit === 1) return 0;
	if (fit > 0 && runs.length - fit === 1) {
		if (sumGaps(runs) <= spaceLeft) return runs.length;
		fit -= 1;
		if (fit === 1) return 0;
	}
	return fit;
}

function makeEngine(
	design: ResumeDesign,
	metrics: MetricsTable,
	maxWidth: number,
): Engine {
	const spec = TEMPLATE_REGISTRY[design.template];
	const geom = PAGE_GEOMETRY[design.paperSize];
	const face = design.typography.face;
	const size = clampTypographySize(design.typography.sizePt, spec.id, face);
	return {
		geom,
		margin: PAGE_MARGIN,
		maxWidth,
		face,
		pair: facePair(metrics, design.typography.face),
		size,
		k: size / 10,
		leading: LEADING_RATIO[design.typography.leading],
		density: DENSITY_SCALE[spec.density],
		headingCase: design.typography.headingCase,
		continueRoles: spec.maxPages !== 1,
		printPageNumbers: spec.maxPages === null,
		spec,
		condenseRoles: spec.id === "skills-first",
	};
}

export function paginate(
	doc: ResumeDocument,
	design: ResumeDesign,
	metrics: MetricsTable,
): PaginateResult {
	const spec = TEMPLATE_REGISTRY[design.template];
	const columns = columnGeometry(design.paperSize, spec);
	const geom = columns.geom;
	const headerEngine = makeEngine(design, metrics, columns.contentWidth);
	const mainEngine = makeEngine(design, metrics, columns.main.width);
	const sideEngine = columns.side
		? makeEngine(design, metrics, columns.side.width)
		: null;

	const sections = visibleSections({ ...doc, design });
	const sideIds = new Set(spec.sidebar?.sections ?? []);
	const mainSections = sections.filter((id) => !sideIds.has(id));
	const sideSections = (spec.sidebar?.sections ?? []).filter((id) =>
		sections.includes(id),
	);

	const header = headerClusters({ ...doc, design }, headerEngine);
	const mainClusters = sectionClusters(
		{ ...doc, design },
		mainEngine,
		mainSections,
	);
	const sideClusters = sideEngine
		? sectionClusters({ ...doc, design }, sideEngine, sideSections)
		: [];

	const pages: Page[] = [{ index: 0, blocks: [] }];
	const bottom = geom.height - PAGE_MARGIN;

	const remaining = (cursor: Cursor) => bottom - cursor.y;

	const ensurePage = (index: number) => {
		while (pages.length <= index) {
			pages.push({ index: pages.length, blocks: [] });
		}
	};

	const turnPage = (cursor: Cursor) => {
		cursor.page += 1;
		ensurePage(cursor.page);
		cursor.y = PAGE_MARGIN;
	};

	const emitRun = (cursor: Cursor, run: Run) => {
		if (run.kind === "gap") {
			cursor.y += run.gap;
			return;
		}
		ensurePage(cursor.page);
		const page = pages[cursor.page];
		if (!page) return;
		const x = round(cursor.x + (run.offsetX ?? 0));
		const width = round(run.width ?? cursor.width);
		if (run.kind === "rect") {
			page.blocks.push({
				page: page.index,
				x,
				y: round(cursor.y),
				width,
				height: round(run.height ?? run.gap),
				kind: "rect",
				face: run.face,
				sizePt: 0,
				weight: run.weight,
				color: run.color,
				sourceId: run.sourceId,
			});
			if (run.advance !== false) cursor.y += run.height ?? run.gap;
			return;
		}
		const block: Block = {
			page: page.index,
			x,
			y: round(cursor.y),
			width,
			height: round(run.kind === "rule" ? run.sizePt || 0.6 : run.gap),
			kind: run.kind === "rule" ? "rule" : run.kind,
			text: run.text,
			face: run.face,
			sizePt: round(run.sizePt),
			weight: run.weight,
			color: run.color === "band" ? "mute" : run.color,
			sourceId: run.sourceId,
		};
		page.blocks.push(block);
		if (run.advance !== false) cursor.y += run.gap;
	};

	const emitRuns = (cursor: Cursor, runs: Run[]) => {
		for (const run of runs) emitRun(cursor, run);
	};

	const placeAtomic = (cursor: Cursor, runs: Run[]) => {
		const height = sumGaps(runs);
		if (height > remaining(cursor) && cursor.y > PAGE_MARGIN) turnPage(cursor);
		emitRuns(cursor, runs);
	};

	const placeFlow = (cursor: Cursor, runs: Run[]) => {
		let rest = runs;
		while (rest.length > 0) {
			if (sumGaps(rest) <= remaining(cursor)) {
				emitRuns(cursor, rest);
				return;
			}
			const fit = splitIndex(rest, remaining(cursor));
			if (fit === 0) {
				if (cursor.y > PAGE_MARGIN) {
					turnPage(cursor);
					continue;
				}
				const first = rest[0];
				if (!first) return;
				emitRun(cursor, first);
				rest = rest.slice(1);
				continue;
			}
			emitRuns(cursor, rest.slice(0, fit));
			rest = rest.slice(fit);
			if (rest.length > 0) turnPage(cursor);
		}
	};

	const continuationRun = (
		engine: Engine,
		employer: string,
		sourceId: string,
	): Run[] =>
		makeRun(engine, `${employer} (continued)`, {
			size: 11 * engine.k,
			weight: 600,
			gap: space(engine, 13 * engine.k),
			sourceId,
		});

	const placeRole = (cursor: Cursor, engine: Engine, role: RoleParts) => {
		const headerOf = (continued: boolean) =>
			continued && engine.continueRoles
				? continuationRun(engine, role.employer, role.roleId)
				: role.header;

		const whole =
			sumGaps(role.header) +
			role.bullets.reduce((sum, bullet) => sum + sumGaps(bullet), 0) +
			sumGaps(role.tail);
		if (whole <= remaining(cursor)) {
			emitRuns(cursor, role.header);
			for (const bullet of role.bullets) emitRuns(cursor, bullet);
			emitRuns(cursor, role.tail);
			return;
		}

		const minTake = Math.min(2, role.bullets.length);
		let prelude = sumGaps(role.header);
		for (let i = 0; i < minTake; i++) {
			prelude += sumGaps(role.bullets[i] ?? []);
		}
		if (prelude > remaining(cursor) && cursor.y > PAGE_MARGIN) turnPage(cursor);

		let continued = false;
		let placedThisPage = 0;

		const emitHeader = () => {
			emitRuns(cursor, headerOf(continued));
			continued = true;
			placedThisPage = 0;
		};

		emitHeader();

		let index = 0;
		while (index < role.bullets.length) {
			const bullet = role.bullets[index];
			if (!bullet) break;
			const left = role.bullets.length - index;

			if (sumGaps(bullet) <= remaining(cursor)) {
				if (left === 2) {
					const nextBullet = role.bullets[index + 1] ?? [];
					const pair = sumGaps(bullet) + sumGaps(nextBullet);
					if (pair <= remaining(cursor)) {
						emitRuns(cursor, bullet);
						emitRuns(cursor, nextBullet);
						placedThisPage += 2;
						index += 2;
						continue;
					}
					if (placedThisPage >= 2) {
						turnPage(cursor);
						emitHeader();
						continue;
					}
				}
				emitRuns(cursor, bullet);
				placedThisPage += 1;
				index += 1;
				continue;
			}

			const fit = splitIndex(bullet, remaining(cursor));
			if (fit === 0) {
				if (cursor.y > PAGE_MARGIN) {
					turnPage(cursor);
					emitHeader();
					continue;
				}
				const first = bullet[0];
				if (!first) {
					index += 1;
					continue;
				}
				emitRun(cursor, first);
				role.bullets[index] = bullet.slice(1);
				placedThisPage += 1;
				continue;
			}
			emitRuns(cursor, bullet.slice(0, fit));
			role.bullets[index] = bullet.slice(fit);
			placedThisPage += 1;
			turnPage(cursor);
			emitHeader();
		}

		if (sumGaps(role.tail) > remaining(cursor) && cursor.y > PAGE_MARGIN) {
			turnPage(cursor);
			if (engine.continueRoles) emitHeader();
		}
		emitRuns(cursor, role.tail);
	};

	const placeClusters = (
		cursor: Cursor,
		engine: Engine,
		clusters: Cluster[],
	) => {
		for (let i = 0; i < clusters.length; i++) {
			const cluster = clusters[i];
			if (!cluster) continue;
			const next = clusters[i + 1];
			if (cluster.keepWithNext && next) {
				const need =
					(cluster.kind === "role"
						? minHeight(cluster)
						: sumGaps(
								cluster.kind === "atomic" || cluster.kind === "flow"
									? cluster.runs
									: [],
							)) + minHeight(next);
				if (need > remaining(cursor) && cursor.y > PAGE_MARGIN)
					turnPage(cursor);
			}
			if (cluster.kind === "atomic") placeAtomic(cursor, cluster.runs);
			else if (cluster.kind === "flow") placeFlow(cursor, cluster.runs);
			else placeRole(cursor, engine, cluster.role);
		}
	};

	const headerCursor: Cursor = {
		page: 0,
		x: PAGE_MARGIN,
		width: columns.contentWidth,
		y: PAGE_MARGIN,
	};
	placeClusters(headerCursor, headerEngine, header);
	const bodyY = headerCursor.y;

	const mainCursor: Cursor = {
		page: 0,
		x: columns.main.x,
		width: columns.main.width,
		y: bodyY,
	};
	placeClusters(mainCursor, mainEngine, mainClusters);

	if (columns.side && sideEngine) {
		const sideCursor: Cursor = {
			page: 0,
			x: columns.side.x,
			width: columns.side.width,
			y: bodyY,
		};
		placeClusters(sideCursor, sideEngine, sideClusters);
	}

	const trailing = pages[pages.length - 1];
	if (pages.length > 1 && trailing && trailing.blocks.length === 0) {
		pages.pop();
	}

	if (headerEngine.printPageNumbers) {
		const size = 8;
		for (const page of pages) {
			const label = String(page.index + 1);
			const width = widthOfText(label, metricsFor(headerEngine, 400), size);
			page.blocks.push({
				page: page.index,
				x: round(geom.width - PAGE_MARGIN - width),
				y: round(geom.height - PAGE_MARGIN / 2 - size),
				width: round(width),
				height: size,
				kind: "text",
				text: label,
				face: headerEngine.face,
				sizePt: size,
				weight: 400,
				color: "mute",
			});
		}
	}

	const lastPage = pages[pages.length - 1] ?? pages[0];
	if (!lastPage) {
		return {
			pages,
			fit: { status: "fits", slackMm: 0, overflowLines: 0, culprits: [] },
		};
	}
	const lastBottom = lastPage.blocks.reduce((max, block) => {
		if (headerEngine.printPageNumbers && block.y > bottom) return max;
		if (block.kind === "rect") return Math.max(max, block.y + block.height);
		return Math.max(max, block.y + (block.kind === "rule" ? 0 : block.height));
	}, PAGE_MARGIN);
	const slackPt = Math.max(0, bottom - lastBottom);
	const slackMm = ptToMm(slackPt);
	const maxPages = spec.maxPages;
	const lastLines = lineCount(
		lastPage.blocks.filter((block) => block.y < bottom),
	);

	let overflowLines = 0;
	const culprits: string[] = [];
	if (maxPages !== null && pages.length > maxPages) {
		for (const page of pages.slice(maxPages)) {
			overflowLines += lineCount(page.blocks);
			for (const block of page.blocks) {
				if (block.sourceId && !culprits.includes(block.sourceId)) {
					culprits.push(block.sourceId);
				}
			}
		}
	}

	let status: FitStatus = "fits";
	if (lastLines > 0 && lastLines < 5 && pages.length > 1) {
		status = "stranded";
	} else if (maxPages !== null && pages.length > maxPages) {
		status = "spills";
	} else if (slackMm < 3) {
		status = "tight";
	}

	return {
		pages,
		fit: {
			status,
			slackMm: round(slackMm),
			overflowLines,
			culprits,
		},
	};
}
