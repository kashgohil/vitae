import {
	type FaceMetrics,
	type FacePair,
	facePair,
	type MetricsTable,
} from "./metrics";
import {
	contactLine,
	displayUrl,
	formatYearMonthRange,
	formatYearRange,
	roleHeading,
} from "./plain-text";
import type { ResumeDesign } from "./schema/design";
import type { ResumeDocument, ResumeRoleBlock } from "./schema/document";
import type { SectionId, TemplateSpec } from "./schema/template";
import type { ResumeFace } from "./schema/typography";
import {
	clampTypographySize,
	DENSITY_SCALE,
	TEMPLATE_REGISTRY,
	typographySizeRange,
} from "./templates";

export const PAGE_GEOMETRY = {
	letter: { width: 612, height: 792 },
	a4: { width: 595.28, height: 841.89 },
} as const;

/*
 * Two margins, not one: the side margin sets the measure and the top and bottom
 * only buy back page. Widening the measure past this starts costing legibility,
 * so the vertical is the one that gives.
 */
export const PAGE_MARGIN = 51;
export const PAGE_MARGIN_Y = 44;

/*
 * Baseline to baseline, as a multiple of the type size. `normal` is 1.2, the
 * value a book is set at and the one the reference resume uses: 1.3 is a page
 * of copy, not a page a reader scans, and over forty lines it costs six of
 * them.
 */
export const LEADING_RATIO = {
	tight: 1.15,
	normal: 1.2,
	open: 1.35,
} as const;

export type BlockColor = "ink" | "mute" | "band" | "link";

/*
 * Four ways a run can be set that its x, y and weight cannot carry. The
 * absolutely placed renderers -- the preview and the PDF -- take x as the
 * authority and read these for the drawing itself; Word reflows the page and
 * has only these to go on, which is why `align` is recorded at all when the
 * engine has already centred the run by hand.
 */
export type BlockStyle = {
	/** An organisation, a caption, a project's blurb: slanted, never bold. */
	italic?: boolean;
	/** Word spaces stretch to the run's width. Never the last line of a text. */
	justify?: boolean;
	/** A large initial, then capitals set smaller for the rest of the label. */
	smallCaps?: boolean;
	/** Why the run sits where it does, for the renderer that reflows. */
	align?: "center";
};

export type Block = BlockStyle & {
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
	/**
	 * How far below the block's top the run sits on its line, defaulting to its
	 * own size. Runs sharing a row keep one y -- that is what marks them as one
	 * line to a renderer that reflows -- so a smaller run set beside a larger one
	 * carries the larger one's baseline here rather than moving off the row.
	 */
	baseline?: number;
};

export type Page = { index: number; blocks: Block[] };

export type FitStatus = "fits" | "tight" | "spills" | "stranded";

/**
 * How much of the column a last page has to fill to count as a page rather
 * than an orphan. Under a third of it and the sheet a reader turns to is
 * mostly margin, whether the sliver on it runs to four lines or to nine.
 */
export const STRANDED_SHARE = 1 / 3;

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

type Run = BlockStyle & {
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
	/** A gap that tops the space up to `gap` instead of adding `gap` to it. */
	absorb?: boolean;
	/** Sit on this baseline rather than the run's own size. */
	baseline?: number;
	/**
	 * This paragraph asked to be justified and could not be, because a line in
	 * it would have needed a river to reach the measure. It is the signal that
	 * the document cannot be set justified, not a setting of its own.
	 */
	loose?: true;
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
	/**
	 * Space opened since the last line was set. An absorbing gap tops this up to
	 * its own size rather than adding to it, which is how a section label keeps
	 * the same air above it whether it follows a paragraph or a bulleted list.
	 */
	advanced: number;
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
	/** Title and dates on one row, the organisation italic on the next. */
	splitEntries: boolean;
	justifyBody: boolean;
	groupSkills: boolean;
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
				out += "-";
				break;
			// Every face here carries an en dash, and it is what a date range and
			// a bullet's mark are set with. An em dash folds into it.
			case "–":
			case "—":
				out += "–";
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

/**
 * `firstWidth` is the measure the opening line has to live in when something
 * already sits on that line -- a bold label a skills group leads with. Every
 * line after it returns to the full measure.
 */
export function wrapText(
	text: string,
	metrics: FaceMetrics,
	sizePt: number,
	maxWidth: number,
	firstWidth = maxWidth,
): string[] {
	const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const lines: string[] = [];
	let current = "";
	for (const word of words) {
		const next = current ? `${current} ${word}` : word;
		const measure = lines.length === 0 ? firstWidth : maxWidth;
		if (widthOfText(next, metrics, sizePt) > measure && current) {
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

/**
 * Lines of type on the page. A bullet's marker hangs on the same baseline as
 * the first line of its text, so counting it would count that line twice.
 */
function lineCount(blocks: Block[]): number {
	return blocks.filter((block) => block.kind === "text").length;
}

/** A change to the design that would settle the page, and how to name it. */
export type FitRemedy = { design: ResumeDesign; label: string };

/** The leadings, loosest first, so a step along this is a step tighter. */
const LEADING_ORDER = ["open", "normal", "tight"] as const;

/** Every size the template and the face allow, from the current one down. */
function sizeSteps(design: ResumeDesign): number[] {
	const [smallest] = typographySizeRange(
		design.template,
		design.typography.face,
	);
	const steps: number[] = [];
	for (
		let size = design.typography.sizePt;
		size >= smallest - 0.001;
		size -= 0.5
	) {
		steps.push(round(size));
	}
	return steps;
}

function fitLabel(
	leading: ResumeDesign["typography"]["leading"] | null,
	sizePt: number | null,
): string {
	const parts: string[] = [];
	if (leading) parts.push(`${leading === "tight" ? "Tighten" : "Close"} leading`);
	if (sizePt) parts.push(`set ${sizePt}pt`);
	return parts.join(", ") || "Keep the setting";
}

type Candidate = FitRemedy & { cost: number };

/**
 * Every setting tighter than the one the writer chose, ordered by how much of
 * their choice it disturbs. Leading moves before size, because lines standing
 * closer together costs a reader less than smaller letters do.
 */
function fitCandidates(design: ResumeDesign): Candidate[] {
	const from = LEADING_ORDER.indexOf(
		design.typography.leading as (typeof LEADING_ORDER)[number],
	);
	const leadings = from < 0 ? [design.typography.leading] : LEADING_ORDER.slice(from);
	const sizes = sizeSteps(design);
	const out: Candidate[] = [];
	leadings.forEach((leading, step) => {
		sizes.forEach((sizePt, drop) => {
			if (step === 0 && drop === 0) return;
			out.push({
				design: {
					...design,
					typography: { ...design.typography, leading, sizePt },
				},
				label: fitLabel(step > 0 ? leading : null, drop > 0 ? sizePt : null),
				cost: step + drop,
			});
		});
	});
	return out.sort((left, right) => left.cost - right.cost);
}

/** A page that holds the document without orphaning a sheet of it. */
function settled(status: FitStatus): boolean {
	return status === "fits" || status === "tight";
}

/**
 * The smallest change to the design that would settle the page, or null if the
 * page is already settled -- or if nothing the design can reach would settle
 * it, which is the document's answer to give, not the engine's.
 */
export function suggestFit(
	doc: ResumeDocument,
	design: ResumeDesign,
	metrics: MetricsTable,
): FitRemedy | null {
	if (settled(paginate(doc, design, metrics).fit.status)) return null;
	for (const candidate of fitCandidates(design)) {
		if (settled(paginate(doc, candidate.design, metrics).fit.status)) {
			return { design: candidate.design, label: candidate.label };
		}
	}
	return null;
}

export function culpritLabel(doc: ResumeDocument, sourceId: string): string {
	if (sourceId === "summary") return "Summary";
	if (sourceId === "skills") return "Skills";
	if (sourceId === "contact") return "Contact";
	const role = doc.experience.find((item) => item.roleId === sourceId);
	if (role) return roleHeading(role);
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
	const project = doc.projects.find((item) => item.id === sourceId);
	if (project) return project.name;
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
	// The mark a bullet hangs on is furniture, not a word off the page.
	if (/^[-–—•]$/.test(trimmed)) return true;
	if (LAYOUT_CHROME.has(trimmed)) return true;
	const grouped = trimmed.match(/^([A-Za-z]+):\s/);
	if (grouped && LAYOUT_CHROME.has(grouped[1] ?? "")) return false;
	// A group's label, set on its own so the items can run on after it.
	if (LAYOUT_CHROME.has(trimmed.replace(/:$/, ""))) return true;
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

/**
 * Where a section rule sits under its heading, as a share of the heading size.
 * Far enough to clear a descender in "Summary", and no further: the rule belongs
 * to the heading, and every point here is a point of page.
 */
const RULE_DROP = 1.26;

/*
 * The vertical rhythm, at the 10pt reference size and before density scales it.
 * Every value is a baseline-to-baseline advance, so lineGap() may floor it: a
 * gap smaller than the type it follows buys nothing, it just hits the floor.
 * These are the spaces between things, and on a page whose whole job is to hold
 * as much as it can legibly hold, each of them has to earn its points.
 */
const GAP = {
	/** A title to the caption underneath it. */
	title: 12,
	/** A caption line: a date, a link, a "Skills used" tail. */
	meta: 10,
	/** The caption that closes the head of an entry, before its bullets. */
	captionTail: 20,
	/** One entry to the next inside a section. */
	entry: 12,
	/** One marked line to the next: a bullet is its own paragraph. */
	bulletTail: 15.4,
	/** One skills group to the next -- single lines, so they stand further apart. */
	groupTail: 17.2,
	/**
	 * The last point of a role to the caption that closes it. Less than one
	 * point to the next, which is what tells a reader the caption belongs to
	 * the role above it rather than to the one below.
	 */
	captionLead: 12,
	/**
	 * One role to the next. The whole rest, not an addition to what the line
	 * above already left: a role has to stand further apart from its neighbour
	 * than its own points stand from each other, or the entries run together.
	 */
	roleTail: 21,
	/**
	 * Above a section heading: the total space, not an addition to it. Whatever
	 * the section above left behind counts towards this.
	 */
	heading: 26.4,
	/** A section rule to the first line under it. */
	rule: 4,
	/** Between the lines of the page header. */
	header: 21,
	/** Below the header -- the one gap that has to close a block, not open one. */
	headerTail: 25,
} as const;

/**
 * The type scale, as multiples of the body size -- the one the reference is
 * set on, which is a 10pt document: \LARGE for the name, \Large for a section
 * label, \small for the contact line, and everything else at \normalsize.
 */
const SIZE = {
	name: 17.3,
	headline: 10,
	contact: 9,
	heading: 14.4,
	/**
	 * A plain section label, for the templates that do not set one in small
	 * capitals. It has to stand above the entry titles it introduces: a label
	 * set smaller than its own entries reads as belonging to them.
	 */
	headingPlain: 12,
	/** An entry's title where a date shares the row and holds the other end. */
	entryTitle: 10,
	/** An entry's title where the title carries the row alone. */
	entryTitleWide: 11,
} as const;

/**
 * An entry hangs off its section label by this much: the labels sit flush on
 * the margin and everything under them is stepped in, which is what makes the
 * sections read as sections without a second rule.
 */
const ENTRY_INDENT = 5;

/** Shift a laid-out row sideways, keeping its own internal offsets. */
function indentRuns(runs: Run[], dx: number): Run[] {
	if (dx === 0) return runs;
	return runs.map((run) =>
		run.kind === "gap" ? run : { ...run, offsetX: (run.offsetX ?? 0) + dx },
	);
}

function lineGap(sizePt: number, gap: number): number {
	return Math.max(gap, sizePt * MIN_ADVANCE);
}

/**
 * How far a word space may open before justification costs more than a flush
 * right edge buys. The engine does not hyphenate, so over a long measure a line
 * turns up now and then that only a doubled space could stretch, and a river
 * running down the page reads worse than a ragged edge ever did.
 */
export const MAX_JUSTIFY_STRETCH = 0.35;

/**
 * How far the word spaces on a line would have to open to reach the measure,
 * as a share of a space's own width.
 */
function justifyStretch(
	line: string,
	metrics: FaceMetrics,
	sizePt: number,
	width: number,
): number {
	const gaps = line.split(" ").filter(Boolean).length - 1;
	if (gaps < 1) return 0;
	const spaceWidth = widthOfText(" ", metrics, sizePt);
	if (spaceWidth <= 0) return 0;
	const slack = width - widthOfText(line, metrics, sizePt);
	return slack <= 0 ? 0 : slack / gaps / spaceWidth;
}

/**
 * A paragraph is set one way throughout: justifying some of its lines and
 * letting the rest fall ragged reads as a mistake rather than as a setting. So
 * one line too loose to justify takes the whole paragraph with it.
 */
function paragraphJustifies(
	lines: string[],
	metrics: FaceMetrics,
	sizePt: number,
	width: number,
): boolean {
	// The line that ends a text is set as it falls, so it never votes.
	return lines
		.slice(0, -1)
		.every(
			(line) =>
				justifyStretch(line, metrics, sizePt, width) <= MAX_JUSTIFY_STRETCH,
		);
}

function makeRun(
	engine: Engine,
	text: string,
	opts: BlockStyle & {
		size: number;
		weight?: 400 | 600;
		color?: BlockColor;
		gap: number;
		kind?: "text" | "bullet";
		sourceId?: string;
		maxWidth?: number;
		firstWidth?: number;
		offsetX?: number;
		width?: number;
		advance?: boolean;
	},
): Run[] {
	const weight = opts.weight ?? 400;
	const maxWidth = opts.maxWidth ?? engine.maxWidth;
	const metrics = metricsFor(engine, weight);
	const lines = wrapText(text, metrics, opts.size, maxWidth, opts.firstWidth);
	const gap = lineGap(opts.size, opts.gap);
	const last = lines.length - 1;
	const justifies =
		opts.justify === true &&
		paragraphJustifies(
			lines,
			metrics,
			opts.size,
			opts.width ?? opts.maxWidth ?? maxWidth,
		);
	return lines.map((line, index) => {
		/* A centred line is measured, not stretched: it takes its own width and
		   the slack is split either side of it. */
		const width =
			opts.align === "center"
				? widthOfText(line, metrics, opts.size)
				: (opts.width ?? opts.maxWidth);
		const offsetX =
			opts.align === "center"
				? (opts.offsetX ?? 0) + (maxWidth - (width ?? maxWidth)) / 2
				: opts.offsetX;
		return {
			kind: opts.kind ?? "text",
			text: line,
			sizePt: opts.size,
			weight,
			color: opts.color ?? "ink",
			gap,
			sourceId: opts.sourceId,
			face: engine.face,
			offsetX,
			width,
			advance: opts.advance,
			italic: opts.italic,
			smallCaps: opts.smallCaps,
			align: opts.align,
			// The line that ends a text is set as it falls. Stretching it would
			// space out a half-empty line to the full measure.
			justify: justifies && index < last ? true : undefined,
			loose: opts.justify === true && !justifies ? true : undefined,
		};
	});
}

function headingLabel(engine: Engine, label: string): string {
	return engine.headingCase === "caps" ? label.toUpperCase() : label;
}

/** How much smaller the capitals are than the initial that opens them. */
export const SMALL_CAPS = 0.78;

/**
 * A small-capital label keeps its own casing: the renderers set the initial at
 * `size` and the rest as capitals at `SMALL_CAPS` of it, so the width is the
 * sum of two measures rather than one.
 */
function smallCapsWidth(engine: Engine, text: string, size: number): number {
	const metrics = metricsFor(engine, 600);
	return (
		widthOfText(text.slice(0, 1), metrics, size) +
		widthOfText(text.slice(1).toUpperCase(), metrics, size * SMALL_CAPS)
	);
}

function headingRuns(engine: Engine, label: string): Run[] {
	/* Small capitals are a way of setting capitals, so a writer who asked for
	   title case has asked out of them. */
	const smallCaps =
		engine.spec.heading === "small-caps" && engine.headingCase === "caps";
	const title = smallCaps ? label : headingLabel(engine, label);
	const size = (smallCaps ? SIZE.heading : SIZE.headingPlain) * engine.k;
	const width = smallCaps
		? smallCapsWidth(engine, title, size)
		: widthOfText(title, metricsFor(engine, 600), size);
	const ruleWidth = engine.spec.rule === "full" ? engine.maxWidth : width;
	/*
	 * A heading's space sits above it, not below: that is what groups it with the
	 * section it opens rather than the one it follows. So the gap before the
	 * heading pays for the separation, and the rule sits close to its content.
	 */
	const runs: Run[] = [
		{
			kind: "gap",
			sizePt: 0,
			weight: 400,
			color: "ink",
			gap: space(engine, GAP.heading * engine.k),
			// Tops the space up rather than adding to it, so a label keeps the same
			// air whether a paragraph or a bulleted list ran out above it.
			absorb: true,
			face: engine.face,
		},
		// The rule lands where this run ends, so the label has to clear its own
		// descender first — density never squeezes the rule up into the type.
		// Without a rule the heading still needs that room: nothing else separates
		// it from the entry title below, and two bold lines cannot share an edge.
		...makeRun(engine, title, {
			size,
			weight: 600,
			smallCaps: smallCaps || undefined,
			gap:
				size * RULE_DROP +
				(engine.spec.rule === "none" ? space(engine, GAP.rule * engine.k) : 0),
		}),
	];
	if (engine.spec.rule !== "none") {
		runs.push({
			kind: "rule",
			sizePt: 0.6,
			weight: 400,
			color: "mute",
			// A hairline is not a line of type and does not need a line's advance.
			gap: space(engine, GAP.rule * engine.k),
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
		metaColor?: BlockColor;
		metaItalic?: boolean;
		/** What the row leaves behind it. A caption line wants less than an entry. */
		tailGap?: number;
	},
): Run[] {
	const metaColor = opts.metaColor ?? "mute";
	const tailGap = opts.tailGap ?? space(engine, GAP.meta * engine.k);
	if (engine.spec.dates !== "right" || !date) {
		const runs = makeRun(engine, title, {
			size: opts.titleSize,
			weight: opts.bold === false ? 400 : 600,
			gap: space(engine, GAP.title * engine.k),
			sourceId: opts.sourceId,
		});
		if (date) {
			runs.push(
				...makeRun(engine, date, {
					size: opts.metaSize,
					color: metaColor,
					italic: opts.metaItalic,
					gap: tailGap,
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
		gap: space(engine, GAP.title * engine.k),
		sourceId: opts.sourceId,
		maxWidth: titleWidth,
		width: titleWidth,
	});
	const dateRun: Run = {
		kind: "text",
		text: date,
		sizePt: opts.metaSize,
		weight: 400,
		color: metaColor,
		italic: opts.metaItalic,
		gap: 0,
		sourceId: opts.sourceId,
		face: engine.face,
		offsetX: engine.maxWidth - dateWidth,
		width: dateWidth,
		advance: false,
		// It shares the row with the title, so it sits on the title's line rather
		// than on its own, smaller one.
		baseline: opts.titleSize,
	};
	const first = titles[0];
	if (!first) {
		return [
			{
				...dateRun,
				advance: true,
				gap: lineGap(opts.metaSize, tailGap),
				// Nothing shares the row after all: it keeps its own baseline.
				baseline: undefined,
			},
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

/**
 * How far a bullet's text hangs off its marker, as a share of the body size.
 * The marker sits in that space; every line of the text, first or fifth, starts
 * at the far edge of it, which is what makes the block read as one paragraph
 * with a mark beside it rather than a line that happens to start with a dash.
 */
const HANG = 1.07;

/** A marker hanging in the indent, on the baseline of the first line it marks. */
function markerRun(engine: Engine, marker: string, sourceId?: string): Run {
	return {
		kind: "bullet",
		// Set straight, not through toWinAnsi: an en dash is what the mark is,
		// and every face here carries one.
		text: marker,
		sizePt: engine.size,
		weight: 400,
		color: "ink",
		gap: 0,
		sourceId,
		face: engine.face,
		width: widthOfText(marker, metricsFor(engine, 400), engine.size),
		advance: false,
	};
}

function bulletRuns(
	engine: Engine,
	text: string,
	opts: { gap: number; sourceId?: string; marker?: string; tail?: number },
): Run[] {
	const hang = engine.size * HANG;
	const measure = Math.max(40, engine.maxWidth - hang);
	const lines = makeRun(engine, text, {
		size: engine.size,
		gap: opts.gap,
		sourceId: opts.sourceId,
		maxWidth: measure,
		width: measure,
		offsetX: hang,
		justify: engine.justifyBody || undefined,
	});
	if (lines.length === 0) return [];
	// Its lines run on at the body's leading; the bullet itself closes with more,
	// which is what separates one point from the next.
	const close = lines.at(-1);
	if (close) {
		close.gap = lineGap(
			close.sizePt,
			space(engine, (opts.tail ?? GAP.bulletTail) * engine.k),
		);
	}
	return [markerRun(engine, opts.marker ?? "–", opts.sourceId), ...lines];
}

/** A stretch of a paragraph set one way: a bold title, an italic journal. */
type Segment = { text: string; italic?: boolean; weight?: 400 | 600 };

/**
 * A paragraph whose setting changes partway through and keeps flowing -- the
 * way a citation runs a bold title into an italic journal and out the other
 * side, wrapping wherever it wraps. Words are measured in their own setting,
 * packed into lines, and each line emitted as one run per stretch of setting.
 */
function flowRuns(
	engine: Engine,
	segments: Segment[],
	opts: {
		gap: number;
		tail?: number;
		sourceId?: string;
		maxWidth?: number;
		offsetX?: number;
		justify?: boolean;
	},
): Run[] {
	const maxWidth = opts.maxWidth ?? engine.maxWidth;
	const size = engine.size;
	const spaceWidth = widthOfText(" ", metricsFor(engine, 400), size);
	type Word = { text: string; segment: Segment; width: number };
	const words: Word[] = [];
	for (const segment of segments) {
		if (!segment.text.trim()) continue;
		const metrics = metricsFor(engine, segment.weight ?? 400);
		for (const word of toWinAnsi(segment.text).split(/\s+/).filter(Boolean)) {
			words.push({
				text: word,
				segment,
				width: widthOfText(word, metrics, size),
			});
		}
	}
	if (words.length === 0) return [];

	const lines: Word[][] = [];
	let line: Word[] = [];
	let width = 0;
	for (const word of words) {
		const added = line.length === 0 ? word.width : spaceWidth + word.width;
		if (line.length > 0 && width + added > maxWidth) {
			lines.push(line);
			line = [word];
			width = word.width;
			continue;
		}
		line.push(word);
		width += added;
	}
	if (line.length > 0) lines.push(line);

	/* The measure a line falls short of, over the width of a space: a paragraph
	   whose lines cannot reach the measure without a river is set ragged. */
	const naturalWidth = (words_: Word[]) =>
		words_.reduce((total, word) => total + word.width, 0) +
		(words_.length - 1) * spaceWidth;
	const justifies =
		opts.justify === true &&
		spaceWidth > 0 &&
		lines.slice(0, -1).every((words_) => {
			const gaps = words_.length - 1;
			if (gaps < 1) return true;
			const slack = maxWidth - naturalWidth(words_);
			return slack <= 0 || slack / gaps / spaceWidth <= MAX_JUSTIFY_STRETCH;
		});

	const runs: Run[] = [];
	const gap = lineGap(size, opts.gap);
	lines.forEach((words_, index) => {
		const last = index === lines.length - 1;
		const gaps = words_.length - 1;
		const natural = naturalWidth(words_);
		// Only a line with another after it is opened out to the measure.
		const stretch = justifies && !last && gaps > 0 ? (maxWidth - natural) / gaps : 0;
		let x = opts.offsetX ?? 0;
		let index_ = 0;
		while (index_ < words_.length) {
			const start = index_;
			const segment = words_[start]?.segment;
			while (index_ < words_.length && words_[index_]?.segment === segment) {
				index_ += 1;
			}
			const run = words_.slice(start, index_);
			const inner = run.length - 1;
			const runWidth =
				run.reduce((total, word) => total + word.width, 0) +
				inner * (spaceWidth + stretch);
			runs.push({
				kind: "text",
				text: run.map((word) => word.text).join(" "),
				sizePt: size,
				weight: segment?.weight ?? 400,
				color: "ink",
				gap: 0,
				sourceId: opts.sourceId,
				face: engine.face,
				offsetX: x,
				width: runWidth,
				advance: false,
				italic: segment?.italic,
				justify: stretch > 0 && inner > 0 ? true : undefined,
				loose: opts.justify === true && !justifies ? true : undefined,
			});
			x += runWidth + spaceWidth + stretch;
		}
		runs.push({
			kind: "gap",
			sizePt: size,
			weight: 400,
			color: "ink",
			gap: last ? lineGap(size, opts.tail ?? opts.gap) : gap,
			face: engine.face,
		});
	});
	return runs;
}

/**
 * A marked line that opens with a bold label -- "Languages: TypeScript, Go".
 * The label holds the start of the first line, and what follows runs on from
 * it and then wraps back under the label, not under the mark.
 */
function labelledBulletRuns(
	engine: Engine,
	label: string,
	text: string,
	opts: { gap: number; sourceId?: string; marker?: string; tail?: number },
): Run[] {
	const hang = engine.size * HANG;
	const measure = Math.max(40, engine.maxWidth - hang);
	if (!label) return bulletRuns(engine, text, opts);
	const labelWidth = widthOfText(
		`${label} `,
		metricsFor(engine, 600),
		engine.size,
	);
	const lines = makeRun(engine, text, {
		size: engine.size,
		gap: opts.gap,
		sourceId: opts.sourceId,
		maxWidth: measure,
		width: measure,
		offsetX: hang,
		firstWidth: measure - labelWidth,
	});
	const first = lines[0];
	if (!first) return [];
	first.offsetX = hang + labelWidth;
	first.width = measure - labelWidth;
	const close = lines.at(-1);
	if (close && opts.tail !== undefined) {
		close.gap = lineGap(close.sizePt, space(engine, opts.tail * engine.k));
	}
	return [
		markerRun(engine, opts.marker ?? "•", opts.sourceId),
		{
			...markerRun(engine, label, opts.sourceId),
			weight: 600,
			offsetX: hang,
			width: labelWidth,
		},
		...lines,
	];
}

/** What the role says it did, one marked paragraph per point. */
function roleBullets(
	engine: Engine,
	role: ResumeRoleBlock,
	bodyGap: number,
): Run[][] {
	const captioned = role.skillsUsed.length > 0;
	const last = role.bullets.length - 1;
	return role.bullets.map((bullet, index) =>
		bulletRuns(engine, bullet.text, {
			gap: bodyGap,
			sourceId: bullet.id,
			/*
			 * The point that ends a role leaves the rest that separates it from the
			 * next one -- unless a caption follows, which leaves only enough for the
			 * caption to read as part of what it closes.
			 */
			tail:
				index < last
					? GAP.bulletTail
					: captioned
						? GAP.captionLead
						: GAP.roleTail,
		}),
	);
}

/** The caption a role closes on, and the rest it takes before the next one. */
function roleTail(
	engine: Engine,
	role: ResumeRoleBlock,
	metaSize: number,
): Run[] {
	if (role.skillsUsed.length > 0) {
		return makeRun(engine, `Skills used: ${role.skillsUsed.join(", ")}`, {
			size: metaSize,
			color: "mute",
			gap: space(engine, GAP.roleTail * engine.k),
			sourceId: role.roleId,
		});
	}
	// With points above it the last one already left the rest. With none, the
	// header did, and it left only an entry's worth -- so top that up.
	if (role.bullets.length > 0) return [];
	return [
		{
			kind: "gap",
			sizePt: 0,
			weight: 400,
			color: "ink",
			gap: space(engine, GAP.roleTail * engine.k),
			absorb: true,
			face: engine.face,
		},
	];
}

function roleCluster(engine: Engine, role: ResumeRoleBlock): Cluster {
	const titleSize = (engine.splitEntries ? SIZE.entryTitle : SIZE.entryTitleWide) * engine.k;
	const metaSize = 9 * engine.k;
	const bodyGap = engine.size * engine.leading;
	const date = [
		formatYearMonthRange(role.startDate, role.endDate),
		role.location,
	]
		.filter(Boolean)
		.join(" | ");

	/*
	 * Condensed: everything that names the role on one line. It is a way of
	 * setting the head of an entry, not a way of dropping what the entry says --
	 * the bullets underneath are what the role was, and they follow as they do
	 * under any other header.
	 */
	if (engine.condenseRoles) {
		const line = [roleHeading(role), date].filter(Boolean).join("  |  ");
		return {
			kind: "role",
			role: {
				roleId: role.roleId,
				employer: role.employer,
				header: makeRun(engine, line, {
					size: titleSize,
					weight: 600,
					gap: space(
						engine,
						(role.bullets.length > 0 ? GAP.captionTail : GAP.entry) * engine.k,
					),
					sourceId: role.roleId,
				}),
				bullets: roleBullets(engine, role, bodyGap),
				tail: roleTail(engine, role, metaSize),
			},
		};
	}

	/*
	 * Split: the title takes the row with the date, and the house it was done
	 * in follows in italic underneath. Joined: one line carries both, and the
	 * date line under it carries the place.
	 */
	const header = engine.splitEntries
		? [
				...pairTitleAndDate(
					engine,
					role.title,
					formatYearMonthRange(role.startDate, role.endDate),
					{
						titleSize,
						metaSize: engine.size,
						metaColor: "ink",
						sourceId: role.roleId,
						tailGap: space(engine, GAP.title * engine.k),
					},
				),
				...makeRun(
					engine,
					// "Ontic Technologies, Pune - Threat Intelligence Platform": the
					// house, where it was, and what it does.
					[
						[role.employer, role.location].filter(Boolean).join(", "),
						role.descriptor,
					]
						.filter(Boolean)
						.join(" - "),
					{
						size: engine.size,
						italic: true,
						gap: space(
							engine,
							(role.bullets.length > 0 ? GAP.captionTail : GAP.entry) *
								engine.k,
						),
						sourceId: role.roleId,
					},
				),
			]
		: pairTitleAndDate(engine, roleHeading(role), date, {
				titleSize,
				metaSize,
				sourceId: role.roleId,
			});
	return {
		kind: "role",
		role: {
			roleId: role.roleId,
			employer: role.employer,
			header,
			bullets: roleBullets(engine, role, bodyGap),
			tail: roleTail(engine, role, metaSize),
		},
	};
}

/**
 * The header closes with a wider gap than it keeps inside itself: that is what
 * makes it read as a block rather than as the first lines of the body. A floor,
 * not a setting -- the last line's own advance wins whenever it is larger.
 */
function closeHeader(engine: Engine, runs: Run[]): Run[] {
	const last = [...runs].reverse().find((run) => run.advance !== false);
	if (last) {
		last.gap = Math.max(
			last.gap,
			lineGap(last.sizePt, space(engine, GAP.headerTail * engine.k)),
		);
	}
	return runs;
}

/**
 * The contact line as the reference sets it: where you are, in ink, then every
 * way of reaching you in link blue, separated by rules and centred a line at a
 * time. A link shows the label its writer gave it -- "LinkedIn", or the domain
 * spelled the way they would say it -- which is why this cannot be one run.
 */
function contactRuns(doc: ResumeDocument, engine: Engine): Run[] {
	const place = [doc.contact.city, doc.contact.region, doc.contact.country]
		.filter(Boolean)
		.join(", ");
	const parts: Array<{ text: string; color: BlockColor }> = [];
	if (place) parts.push({ text: place, color: "ink" });
	if (doc.contact.email) parts.push({ text: doc.contact.email, color: "link" });
	// A number is not an address: nothing opens when you follow it, so setting it
	// in link blue only tells the reader something untrue about the page.
	if (doc.contact.phone) parts.push({ text: doc.contact.phone, color: "ink" });
	for (const link of doc.contact.links) {
		const text = link.label.trim() || displayUrl(link.url);
		if (text) parts.push({ text, color: "link" });
	}
	if (parts.length === 0) return [];

	const size = SIZE.contact * engine.k;
	const metrics = metricsFor(engine, 400);
	const measure = (text: string) => widthOfText(toWinAnsi(text), metrics, size);
	const separator = " | ";
	const separatorWidth = measure(separator);

	// Pack the parts into lines the measure can hold, keeping the rules inside
	// the line they divide -- a line never opens or closes on one.
	const lines: Array<Array<{ text: string; color: BlockColor }>> = [];
	let current: Array<{ text: string; color: BlockColor }> = [];
	let width = 0;
	for (const part of parts) {
		const partWidth = measure(part.text);
		const added = current.length === 0 ? partWidth : separatorWidth + partWidth;
		if (current.length > 0 && width + added > engine.maxWidth) {
			lines.push(current);
			current = [part];
			width = partWidth;
			continue;
		}
		current.push(part);
		width += added;
	}
	if (current.length > 0) lines.push(current);

	const gap = lineGap(size, space(engine, 15 * engine.k));
	const runs: Run[] = [];
	for (const line of lines) {
		const lineWidth = line.reduce(
			(total, part, index) =>
				total + measure(part.text) + (index > 0 ? separatorWidth : 0),
			0,
		);
		let x = (engine.maxWidth - lineWidth) / 2;
		line.forEach((part, index) => {
			if (index > 0) {
				runs.push({
					kind: "text",
					text: separator.trim(),
					sizePt: size,
					weight: 400,
					color: "ink",
					gap: 0,
					sourceId: "contact",
					face: engine.face,
					offsetX: x + measure(" "),
					width: separatorWidth,
					advance: false,
					align: "center",
				});
				x += separatorWidth;
			}
			const partWidth = measure(part.text);
			runs.push({
				kind: "text",
				text: toWinAnsi(part.text),
				sizePt: size,
				weight: 400,
				color: part.color,
				gap: 0,
				sourceId: "contact",
				face: engine.face,
				offsetX: x,
				width: partWidth,
				advance: false,
				align: "center",
			});
			x += partWidth;
		});
		// One line's worth of advance, once, however many runs drew it.
		runs.push({
			kind: "gap",
			sizePt: size,
			weight: 400,
			color: "ink",
			gap,
			face: engine.face,
		});
	}
	return runs;
}

function headerClusters(doc: ResumeDocument, engine: Engine): Cluster[] {
	const nameSize =
		engine.spec.header === "inline"
			? 16 * engine.k
			: engine.spec.header === "centered"
				? SIZE.name * engine.k
				: 18 * engine.k;
	const contact = contactLine(doc, { links: "domain" });
	const after = space(engine, GAP.header * engine.k);

	/*
	 * Centred: a masthead. The name over the line of work over the ways to make
	 * contact, each measured and set about the middle of the measure, and all of
	 * it in black -- there is nothing here a reader should skip.
	 */
	if (engine.spec.header === "centered") {
		const header: Run[] = [
			...makeRun(engine, doc.contact.fullName, {
				size: nameSize,
				weight: 600,
				align: "center",
				gap: after,
				sourceId: "contact",
			}),
		];
		if (doc.headline) {
			header.push(
				...makeRun(engine, doc.headline, {
					size: SIZE.headline * engine.k,
					align: "center",
					gap: space(engine, 16 * engine.k),
					sourceId: "contact",
				}),
			);
		}
		header.push(...contactRuns(doc, engine));
		return [{ kind: "atomic", runs: closeHeader(engine, header) }];
	}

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
				doc.headline ? space(engine, GAP.header * engine.k) : after,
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
					// Set against the name on the same row, so it sits on the name's
					// baseline instead of floating half a name above it.
					baseline: nameSize,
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
					gap: after,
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
		return [{ kind: "atomic", runs: closeHeader(engine, header) }];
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
				gap: after,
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
					gap: space(engine, GAP.header * engine.k),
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
					gap: space(engine, GAP.header * engine.k),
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
				gap: padY + space(engine, GAP.headerTail * engine.k),
				face: engine.face,
			},
		];
		return [{ kind: "atomic", runs }];
	}

	const header: Run[] = [
		...makeRun(engine, doc.contact.fullName, {
			size: nameSize,
			weight: 600,
			// The name is set large enough that its own floor governs this.
			gap: after,
			sourceId: "contact",
		}),
	];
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
	return [{ kind: "atomic", runs: closeHeader(engine, header) }];
}

/**
 * A group is set as the writer typed it. The four the app started with were
 * stored as identifiers, so those still get their capital.
 */
function skillGroupLabel(group: string): string {
	const legacy = ["technical", "tools", "methodologies", "languages"];
	if (!legacy.includes(group)) return group;
	return `${group[0]?.toUpperCase() ?? ""}${group.slice(1)}`;
}

function sectionClusters(
	doc: ResumeDocument,
	engine: Engine,
	sections: SectionId[],
): Cluster[] {
	const clusters: Cluster[] = [];
	/*
	 * Section labels sit flush on the margin and their entries step in behind
	 * them. The entries are laid out in a narrower measure and then shifted, so
	 * a right-aligned date still lands on the margin it belongs to.
	 */
	const indent = engine.splitEntries ? ENTRY_INDENT : 0;
	const entryEngine: Engine =
		indent === 0 ? engine : { ...engine, maxWidth: engine.maxWidth - indent };
	const entry = (runs: Run[]): Cluster => ({
		kind: "atomic",
		runs: indentRuns(runs, indent),
	});
	for (const section of sections) {
		if (section === "summary") {
			if (!doc.summary) continue;
			clusters.push({
				kind: "flow",
				runs: makeRun(engine, doc.summary, {
					size: engine.size,
					gap: engine.size * engine.leading,
					sourceId: "summary",
					justify: engine.justifyBody || undefined,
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
						/* The summary's last line already advanced a full body line,
						   so this only tops that up -- and never claws it back. */
						gap: Math.max(
							0,
							space(engine, GAP.entry * engine.k) -
								engine.size * engine.leading,
						),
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
				const cluster = roleCluster(entryEngine, role);
				clusters.push(
					cluster.kind === "role"
						? {
								...cluster,
								role: {
									...cluster.role,
									header: indentRuns(cluster.role.header, indent),
									bullets: cluster.role.bullets.map((lines) =>
										indentRuns(lines, indent),
									),
									tail: indentRuns(cluster.role.tail, indent),
								},
							}
						: cluster,
				);
			}
			continue;
		}
		if (section === "projects") {
			if (doc.projects.length === 0) continue;
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Projects"),
			});
			for (const item of doc.projects) {
				const date =
					item.startDate || item.endDate
						? formatYearMonthRange(item.startDate ?? "", item.endDate ?? null)
						: "";
				/* Split entries hand the right of the row to the address a reader
				   would type in, and keep the dates for the work itself. */
				const trailing = engine.splitEntries
					? displayUrl(item.url) || date
					: date;
				const titleRuns =
					engine.spec.dates === "right"
						? pairTitleAndDate(entryEngine, item.name, trailing, {
								titleSize:
									(engine.splitEntries ? SIZE.entryTitle : SIZE.entryTitleWide) * engine.k,
								metaSize: engine.splitEntries ? engine.size : 9 * engine.k,
								// The address is a link, and the reference sets links blue.
								metaColor: engine.splitEntries ? "link" : "mute",
								sourceId: item.id,
								tailGap: engine.splitEntries
									? space(engine, GAP.title * engine.k)
									: undefined,
							})
						: [
								...makeRun(entryEngine, item.name, {
									size: SIZE.entryTitleWide * engine.k,
									weight: 600,
									gap: space(engine, GAP.title * engine.k),
									sourceId: item.id,
								}),
								...(trailing
									? makeRun(entryEngine, trailing, {
											size: 9 * engine.k,
											color: "mute",
											gap: space(engine, GAP.meta * engine.k),
											sourceId: item.id,
										})
									: []),
							];
				const extra: typeof titleRuns = [];
				if (item.description?.trim()) {
					extra.push(
						...makeRun(entryEngine, item.description.trim(), {
							size: engine.size,
							italic: engine.splitEntries || undefined,
							gap: space(engine, GAP.entry * engine.k),
							sourceId: item.id,
						}),
					);
				}
				if (item.url && !engine.splitEntries) {
					extra.push(
						...makeRun(entryEngine, item.url, {
							size: 9 * engine.k,
							color: "mute",
							gap: space(engine, GAP.meta * engine.k),
							sourceId: item.id,
						}),
					);
				}
				const runs = [...titleRuns, ...extra];
				// The rest a project takes before the next one starts: the same space
				// a caption leaves, so entries stand apart without a rule between them.
				const close = runs.at(-1);
				if (close) {
					close.gap = lineGap(
						close.sizePt,
						space(engine, GAP.captionTail * engine.k),
					);
				}
				clusters.push(entry(runs));
			}
			continue;
		}
		if (section === "publications") {
			if (doc.publications.length === 0) continue;
			clusters.push({
				kind: "atomic",
				keepWithNext: true,
				runs: headingRuns(engine, "Publications"),
			});
			for (const item of doc.publications) {
				/* A citation: the work in bold, where it appeared in italic, and
				   the rest of the reference running on after it. */
				const segments: Segment[] = [
					{ text: `${item.title.trim().replace(/\.$/, "")}.`, weight: 600 },
				];
				if (item.venue?.trim()) {
					segments.push({ text: "In" });
					segments.push({
						text: `${item.venue.trim()}${item.detail?.trim() ? "," : "."}`,
						italic: true,
					});
				}
				if (item.detail?.trim()) {
					segments.push({
						text: item.detail.trim().replace(/\.$/, "") + ".",
					});
				}
				clusters.push(
					entry(
						flowRuns(entryEngine, segments, {
							gap: engine.size * engine.leading,
							tail: space(engine, GAP.captionTail * engine.k),
							sourceId: item.id,
							maxWidth: entryEngine.maxWidth,
							justify: engine.justifyBody || undefined,
						}),
					),
				);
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
				const date =
					item.startDate || item.endDate
						? formatYearMonthRange(item.startDate ?? "", item.endDate ?? null)
						: "";
				/* Split entries put the award and the years it took on the row and
				   the school opposite, the way the reference sets a degree -- and a
				   degree is dated in years. Without a right-hand slot to put the
				   school in, the title keeps it. */
				const split = engine.splitEntries && engine.spec.dates === "right";
				const years = formatYearRange(item.startDate, item.endDate);
				const award = [item.degree, item.field].filter(Boolean).join(" in ");
				const title = split
					? [award, years ? `(${years})` : ""].filter(Boolean).join(" ")
					: [item.degree, item.field, item.institution]
							.filter(Boolean)
							.join(", ");
				const eduRuns =
					engine.spec.dates === "right"
						? pairTitleAndDate(
								entryEngine,
								title,
								split ? item.institution : date,
								{
									titleSize: (split ? SIZE.entryTitle : SIZE.entryTitleWide) * engine.k,
									metaSize: split ? engine.size : 9 * engine.k,
									metaColor: split ? "ink" : "mute",
									metaItalic: split || undefined,
									sourceId: item.id,
									tailGap: split
										? space(engine, GAP.entry * engine.k)
										: undefined,
								},
							)
						: [
								...makeRun(engine, title, {
									size: SIZE.entryTitleWide * engine.k,
									weight: 600,
									gap: space(engine, GAP.title * engine.k),
									sourceId: item.id,
								}),
								...(date
									? makeRun(engine, date, {
											size: 9 * engine.k,
											color: "mute",
											gap: space(engine, GAP.meta * engine.k),
											sourceId: item.id,
										})
									: []),
							];
				clusters.push(entry(eduRuns));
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
							size: SIZE.entryTitleWide * engine.k,
							gap: space(engine, GAP.entry * engine.k),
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
				engine.groupSkills && doc.skillGroups && doc.skillGroups.length > 0;
			if (grouped) {
				for (const group of doc.skillGroups ?? []) {
					clusters.push({
						kind: "flow",
						runs: labelledBulletRuns(
							engine,
							group.group ? `${skillGroupLabel(group.group)}:` : "",
							group.items.join(", "),
							{
								gap: engine.size * engine.leading,
								tail: GAP.groupTail,
								sourceId: "skills",
								marker: "•",
							},
						),
					});
				}
			} else {
				clusters.push({
					kind: "flow",
					runs: makeRun(engine, doc.skills.join(", "), {
						size: engine.size,
						gap: space(engine, GAP.entry * engine.k),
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
		: [
				"summary",
				"experience",
				"projects",
				"education",
				"certifications",
				"skills",
			];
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

/** Every run a list of clusters holds, whatever shape it holds them in. */
function clusterRuns(clusters: Cluster[]): Run[] {
	return clusters.flatMap((cluster) =>
		cluster.kind === "role"
			? [
					...cluster.role.header,
					...cluster.role.bullets.flat(),
					...cluster.role.tail,
				]
			: cluster.runs,
	);
}

/**
 * A document is set one way. Justifying the paragraphs that happen to fall
 * within the measure and letting the rest run ragged reads as a fault in the
 * page rather than as a setting, so one paragraph the engine had to refuse
 * takes the whole document ragged with it.
 */
function justificationHolds(...groups: Cluster[][]): boolean {
	return !groups.some((clusters) =>
		clusterRuns(clusters).some((run) => run.loose),
	);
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
		condenseRoles: spec.entry === "condensed",
		splitEntries: spec.entry === "split",
		justifyBody: spec.body === "justified",
		groupSkills: spec.skills === "grouped",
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

	const build = (main: Engine, side: Engine | null) => ({
		header: headerClusters({ ...doc, design }, headerEngine),
		mainClusters: sectionClusters({ ...doc, design }, main, mainSections),
		sideClusters: side
			? sectionClusters({ ...doc, design }, side, sideSections)
			: [],
	});

	let { header, mainClusters, sideClusters } = build(mainEngine, sideEngine);
	/* Set once to find out whether the measure can carry it, and if it cannot,
	   set again ragged -- the second pass is the same arithmetic, not a guess. */
	if (
		mainEngine.justifyBody &&
		!justificationHolds(header, mainClusters, sideClusters)
	) {
		({ header, mainClusters, sideClusters } = build(
			{ ...mainEngine, justifyBody: false },
			sideEngine ? { ...sideEngine, justifyBody: false } : null,
		));
	}

	const pages: Page[] = [{ index: 0, blocks: [] }];
	const bottom = geom.height - PAGE_MARGIN_Y;

	const remaining = (cursor: Cursor) => bottom - cursor.y;

	const ensurePage = (index: number) => {
		while (pages.length <= index) {
			pages.push({ index: pages.length, blocks: [] });
		}
	};

	const turnPage = (cursor: Cursor) => {
		cursor.page += 1;
		ensurePage(cursor.page);
		cursor.y = PAGE_MARGIN_Y;
		// Nothing sits above the first line of a page, so nothing is owed room.
		cursor.advanced = Number.POSITIVE_INFINITY;
	};

	const emitRun = (cursor: Cursor, run: Run) => {
		if (run.kind === "gap") {
			const step = run.absorb
				? Math.max(0, run.gap - cursor.advanced)
				: run.gap;
			cursor.y += step;
			cursor.advanced += step;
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
			if (run.advance !== false) {
				const step = run.height ?? run.gap;
				cursor.y += step;
				cursor.advanced = step;
			}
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
			italic: run.italic,
			justify: run.justify,
			smallCaps: run.smallCaps,
			align: run.align,
			baseline: run.baseline === undefined ? undefined : round(run.baseline),
		};
		page.blocks.push(block);
		if (run.advance !== false) {
			cursor.y += run.gap;
			cursor.advanced = run.gap;
		}
	};

	const emitRuns = (cursor: Cursor, runs: Run[]) => {
		for (const run of runs) emitRun(cursor, run);
	};

	const placeAtomic = (cursor: Cursor, runs: Run[]) => {
		const height = sumGaps(runs);
		if (height > remaining(cursor) && cursor.y > PAGE_MARGIN_Y)
			turnPage(cursor);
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
				if (cursor.y > PAGE_MARGIN_Y) {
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
			size: SIZE.entryTitleWide * engine.k,
			weight: 600,
			gap: space(engine, GAP.title * engine.k),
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
		if (prelude > remaining(cursor) && cursor.y > PAGE_MARGIN_Y)
			turnPage(cursor);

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
				if (cursor.y > PAGE_MARGIN_Y) {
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

		if (sumGaps(role.tail) > remaining(cursor) && cursor.y > PAGE_MARGIN_Y) {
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
				if (need > remaining(cursor) && cursor.y > PAGE_MARGIN_Y)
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
		y: PAGE_MARGIN_Y,
		advanced: Number.POSITIVE_INFINITY,
	};
	placeClusters(headerCursor, headerEngine, header);
	const bodyY = headerCursor.y;

	const mainCursor: Cursor = {
		page: 0,
		x: columns.main.x,
		width: columns.main.width,
		y: bodyY,
		advanced: headerCursor.advanced,
	};
	placeClusters(mainCursor, mainEngine, mainClusters);

	if (columns.side && sideEngine) {
		const sideCursor: Cursor = {
			page: 0,
			x: columns.side.x,
			width: columns.side.width,
			y: bodyY,
			advanced: headerCursor.advanced,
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
				y: round(geom.height - PAGE_MARGIN_Y / 2 - size),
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
	}, PAGE_MARGIN_Y);
	const slackPt = Math.max(0, bottom - lastBottom);
	const slackMm = ptToMm(slackPt);
	const maxPages = spec.maxPages;
	/*
	 * A last page carrying a sliver of the document is an orphan however many
	 * lines that sliver runs to -- what a reader turns to is a page of margin.
	 * So measure the share of the column it fills, not the lines standing in it.
	 */
	const lastFill = Math.max(0, lastBottom - PAGE_MARGIN_Y);
	const usable = geom.height - PAGE_MARGIN_Y * 2;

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
	if (pages.length > 1 && lastFill > 0 && lastFill < usable * STRANDED_SHARE) {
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
