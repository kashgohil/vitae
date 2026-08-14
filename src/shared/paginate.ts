import {
	type FaceMetrics,
	type FacePair,
	facePair,
	type MetricsTable,
	resolveLayoutFace,
} from "./metrics";
import { contactLine, formatYearMonthRange } from "./plain-text";
import type { ResumeDesign } from "./schema/design";
import type { ResumeDocument, ResumeRoleBlock } from "./schema/document";
import type { ResumeFace } from "./schema/typography";
import { TEMPLATE_REGISTRY } from "./templates";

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

export type Block = {
	page: number;
	x: number;
	y: number;
	width: number;
	height: number;
	kind: "text" | "rule" | "bullet";
	text?: string;
	face: ResumeFace;
	sizePt: number;
	weight: 400 | 600;
	color: "ink" | "mute";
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

type Run = {
	kind: "text" | "bullet" | "rule" | "gap";
	text?: string;
	sizePt: number;
	weight: 400 | 600;
	color: "ink" | "mute";
	gap: number;
	sourceId?: string;
	face: ResumeFace;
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

function ptToMm(pt: number): number {
	return (pt * 25.4) / 72;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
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
	return runs.reduce((total, run) => total + run.gap, 0);
}

function lineCount(blocks: Block[]): number {
	return blocks.filter((block) => block.kind !== "rule").length;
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

type Engine = {
	geom: { width: number; height: number };
	margin: number;
	maxWidth: number;
	face: ResumeFace;
	pair: FacePair;
	size: number;
	k: number;
	leading: number;
	headingCase: ResumeDesign["typography"]["headingCase"];
	continueRoles: boolean;
	printPageNumbers: boolean;
};

function metricsFor(engine: Engine, weight: 400 | 600): FaceMetrics {
	return weight === 600 ? engine.pair.bold : engine.pair.regular;
}

function makeRun(
	engine: Engine,
	text: string,
	opts: {
		size: number;
		weight?: 400 | 600;
		color?: "ink" | "mute";
		gap: number;
		kind?: "text" | "bullet";
		sourceId?: string;
	},
): Run[] {
	const weight = opts.weight ?? 400;
	const lines = wrapText(
		text,
		metricsFor(engine, weight),
		opts.size,
		engine.maxWidth,
	);
	return lines.map((line) => ({
		kind: opts.kind ?? "text",
		text: line,
		sizePt: opts.size,
		weight,
		color: opts.color ?? "ink",
		gap: opts.gap,
		sourceId: opts.sourceId,
		face: engine.face,
	}));
}

function headingRuns(engine: Engine, label: string): Run[] {
	const title = engine.headingCase === "caps" ? label.toUpperCase() : label;
	const size = 10 * engine.k;
	return [
		{
			kind: "gap",
			sizePt: 0,
			weight: 400,
			color: "ink",
			gap: 10 * engine.k,
			face: engine.face,
		},
		...makeRun(engine, title, {
			size,
			weight: 600,
			gap: 6 * engine.k,
		}),
		{
			kind: "rule",
			sizePt: 0.6,
			weight: 400,
			color: "mute",
			gap: 12 * engine.k,
			face: engine.face,
		},
	];
}

function roleCluster(engine: Engine, role: ResumeRoleBlock): Cluster {
	const titleSize = 11 * engine.k;
	const metaSize = 9 * engine.k;
	const bodyGap = engine.size * engine.leading;
	const header = [
		...makeRun(engine, `${role.title}, ${role.employer}`, {
			size: titleSize,
			weight: 600,
			gap: 13 * engine.k,
			sourceId: role.roleId,
		}),
		...makeRun(
			engine,
			[formatYearMonthRange(role.startDate, role.endDate), role.location]
				.filter(Boolean)
				.join(" | "),
			{
				size: metaSize,
				color: "mute",
				gap: 12 * engine.k,
				sourceId: role.roleId,
			},
		),
	];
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
				gap: 12 * engine.k,
				sourceId: role.roleId,
			}),
		);
	}
	tail.push({
		kind: "gap",
		sizePt: 0,
		weight: 400,
		color: "ink",
		gap: 8 * engine.k,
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

function buildClusters(doc: ResumeDocument, engine: Engine): Cluster[] {
	const clusters: Cluster[] = [];
	const header: Run[] = [
		...makeRun(engine, doc.contact.fullName, {
			size: 18 * engine.k,
			weight: 600,
			gap: 20 * engine.k,
			sourceId: "contact",
		}),
	];
	if (doc.headline) {
		header.push(
			...makeRun(engine, doc.headline, {
				size: 11 * engine.k,
				color: "mute",
				gap: 16 * engine.k,
				sourceId: "contact",
			}),
		);
	}
	const contact = contactLine(doc);
	if (contact) {
		header.push(
			...makeRun(engine, contact, {
				size: 9 * engine.k,
				color: "mute",
				gap: 16 * engine.k,
				sourceId: "contact",
			}),
		);
	}
	clusters.push({ kind: "atomic", runs: header });

	for (const section of doc.design.sections.length
		? doc.design.sections
		: ["summary", "experience", "education", "certifications", "skills"]) {
		if (section === "summary") {
			if (doc.summary) {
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
							gap: 16 * engine.k - engine.size * engine.leading,
							face: engine.face,
						},
					],
				});
			}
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
				const runs = makeRun(
					engine,
					[item.degree, item.field, item.institution]
						.filter(Boolean)
						.join(", "),
					{
						size: 11 * engine.k,
						weight: 600,
						gap: 12 * engine.k,
						sourceId: item.id,
					},
				);
				if (item.startDate || item.endDate) {
					runs.push(
						...makeRun(
							engine,
							formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
							{
								size: 9 * engine.k,
								color: "mute",
								gap: 12 * engine.k,
								sourceId: item.id,
							},
						),
					);
				}
				clusters.push({ kind: "atomic", runs });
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
							gap: 12 * engine.k,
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
			clusters.push({
				kind: "flow",
				runs: makeRun(engine, doc.skills.join(", "), {
					size: engine.size,
					gap: 12 * engine.k,
					sourceId: "skills",
				}),
			});
		}
	}

	return clusters;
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

function splitIndex(runs: Run[], space: number): number {
	if (runs.length === 0) return 0;
	let used = 0;
	let fit = 0;
	for (const run of runs) {
		if (used + run.gap > space) break;
		used += run.gap;
		fit += 1;
	}
	if (runs.length < 4) {
		return fit === runs.length ? fit : 0;
	}
	if (fit === 1) return 0;
	if (fit > 0 && runs.length - fit === 1) {
		if (sumGaps(runs) <= space) return runs.length;
		fit -= 1;
		if (fit === 1) return 0;
	}
	return fit;
}

export function paginate(
	doc: ResumeDocument,
	design: ResumeDesign,
	metrics: MetricsTable,
): PaginateResult {
	const spec = TEMPLATE_REGISTRY[design.template];
	const geom = PAGE_GEOMETRY[design.paperSize];
	const face = resolveLayoutFace(design.typography.face);
	const engine: Engine = {
		geom,
		margin: PAGE_MARGIN,
		maxWidth: geom.width - PAGE_MARGIN * 2,
		face,
		pair: facePair(metrics, design.typography.face),
		size: design.typography.sizePt,
		k: design.typography.sizePt / 10,
		leading: LEADING_RATIO[design.typography.leading],
		headingCase: design.typography.headingCase,
		continueRoles: spec.maxPages !== 1,
		printPageNumbers: spec.maxPages === null,
	};

	const clusters = buildClusters({ ...doc, design }, engine);

	const pages: Page[] = [{ index: 0, blocks: [] }];
	let y = PAGE_MARGIN;
	const bottom = geom.height - PAGE_MARGIN;

	const remaining = () => bottom - y;

	const newPage = () => {
		pages.push({ index: pages.length, blocks: [] });
		y = PAGE_MARGIN;
	};

	const emitRun = (run: Run) => {
		if (run.kind === "gap") {
			y += run.gap;
			return;
		}
		const page = pages[pages.length - 1];
		if (!page) return;
		const block: Block = {
			page: page.index,
			x: round(PAGE_MARGIN),
			y: round(y),
			width: round(engine.maxWidth),
			height: round(run.gap),
			kind: run.kind === "rule" ? "rule" : run.kind,
			text: run.text,
			face: run.face,
			sizePt: round(run.sizePt),
			weight: run.weight,
			color: run.color,
			sourceId: run.sourceId,
		};
		if (run.kind === "rule") {
			block.height = 0.6;
		}
		page.blocks.push(block);
		y += run.gap;
	};

	const emitRuns = (runs: Run[]) => {
		for (const run of runs) emitRun(run);
	};

	const placeAtomic = (runs: Run[]) => {
		const height = sumGaps(runs);
		if (height > remaining() && y > PAGE_MARGIN) newPage();
		emitRuns(runs);
	};

	const placeFlow = (runs: Run[]) => {
		let rest = runs;
		while (rest.length > 0) {
			if (sumGaps(rest) <= remaining()) {
				emitRuns(rest);
				return;
			}
			const fit = splitIndex(rest, remaining());
			if (fit === 0) {
				if (y > PAGE_MARGIN) {
					newPage();
					continue;
				}
				const first = rest[0];
				if (!first) return;
				emitRun(first);
				rest = rest.slice(1);
				continue;
			}
			emitRuns(rest.slice(0, fit));
			rest = rest.slice(fit);
			if (rest.length > 0) newPage();
		}
	};

	const continuationRun = (employer: string, sourceId: string): Run[] =>
		makeRun(engine, `${employer} (continued)`, {
			size: 11 * engine.k,
			weight: 600,
			gap: 13 * engine.k,
			sourceId,
		});

	const placeRole = (role: RoleParts) => {
		const headerOf = (continued: boolean) =>
			continued && engine.continueRoles
				? continuationRun(role.employer, role.roleId)
				: role.header;

		const whole =
			sumGaps(role.header) +
			role.bullets.reduce((sum, bullet) => sum + sumGaps(bullet), 0) +
			sumGaps(role.tail);
		if (whole <= remaining()) {
			emitRuns(role.header);
			for (const bullet of role.bullets) emitRuns(bullet);
			emitRuns(role.tail);
			return;
		}

		const minTake = Math.min(2, role.bullets.length);
		let prelude = sumGaps(role.header);
		for (let i = 0; i < minTake; i++) {
			prelude += sumGaps(role.bullets[i] ?? []);
		}
		if (prelude > remaining() && y > PAGE_MARGIN) newPage();

		let continued = false;
		let placedThisPage = 0;

		const emitHeader = () => {
			emitRuns(headerOf(continued));
			continued = true;
			placedThisPage = 0;
		};

		emitHeader();

		let index = 0;
		while (index < role.bullets.length) {
			const bullet = role.bullets[index];
			if (!bullet) break;
			const left = role.bullets.length - index;

			if (sumGaps(bullet) <= remaining()) {
				if (left === 2) {
					const nextBullet = role.bullets[index + 1] ?? [];
					const pair = sumGaps(bullet) + sumGaps(nextBullet);
					if (pair <= remaining()) {
						emitRuns(bullet);
						emitRuns(nextBullet);
						placedThisPage += 2;
						index += 2;
						continue;
					}
					if (placedThisPage >= 2) {
						newPage();
						emitHeader();
						continue;
					}
				}
				emitRuns(bullet);
				placedThisPage += 1;
				index += 1;
				continue;
			}

			const fit = splitIndex(bullet, remaining());
			if (fit === 0) {
				if (y > PAGE_MARGIN) {
					newPage();
					emitHeader();
					continue;
				}
				const first = bullet[0];
				if (!first) {
					index += 1;
					continue;
				}
				emitRun(first);
				role.bullets[index] = bullet.slice(1);
				placedThisPage += 1;
				continue;
			}
			emitRuns(bullet.slice(0, fit));
			role.bullets[index] = bullet.slice(fit);
			placedThisPage += 1;
			newPage();
			emitHeader();
		}

		if (sumGaps(role.tail) > remaining() && y > PAGE_MARGIN) {
			newPage();
			if (engine.continueRoles) emitHeader();
		}
		emitRuns(role.tail);
	};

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
			if (need > remaining() && y > PAGE_MARGIN) newPage();
		}
		if (cluster.kind === "atomic") placeAtomic(cluster.runs);
		else if (cluster.kind === "flow") placeFlow(cluster.runs);
		else placeRole(cluster.role);
	}

	const trailing = pages[pages.length - 1];
	if (pages.length > 1 && trailing && trailing.blocks.length === 0) {
		pages.pop();
	}

	if (engine.printPageNumbers) {
		const size = 8;
		for (const page of pages) {
			const label = String(page.index + 1);
			const width = widthOfText(label, metricsFor(engine, 400), size);
			page.blocks.push({
				page: page.index,
				x: round(geom.width - PAGE_MARGIN - width),
				y: round(geom.height - PAGE_MARGIN / 2 - size),
				width: round(width),
				height: size,
				kind: "text",
				text: label,
				face: engine.face,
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
		if (engine.printPageNumbers && block.y > bottom) return max;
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
