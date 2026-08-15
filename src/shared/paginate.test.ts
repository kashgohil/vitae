import { describe, expect, test } from "bun:test";

import { BUNDLED_METRICS, facePair } from "./metrics";
import {
	columnGeometry,
	isLayoutChrome,
	MAX_JUSTIFY_STRETCH,
	PAGE_GEOMETRY,
	PAGE_MARGIN_Y,
	paginate,
	SMALL_CAPS,
	STRANDED_SHARE,
	suggestFit,
	toWinAnsi,
	widthOfText,
	wrapText,
} from "./paginate";
import {
	displayUrl,
	formatYearMonthRange,
	formatYearRange,
} from "./plain-text";
import { defaultDesign } from "./schema/design";
import type { ResumeDocument } from "./schema/document";
import type { TemplateId } from "./schema/template";
import { applyTemplate, TEMPLATE_ORDER, TEMPLATE_REGISTRY } from "./templates";

function words(count: number, seed: string): string {
	const lexicon = [
		"built",
		"shipped",
		"led",
		"the",
		"platform",
		"across",
		"four",
		"regions",
		"using",
		"Rust",
		"and",
		"Postgres",
		"to",
		"cut",
		"latency",
		"from",
		"800ms",
		"to",
		"120ms",
		"while",
		"keeping",
		"error",
		"rate",
		"under",
		"one",
		"percent",
	];
	const out: string[] = [];
	let n = seed.length + count;
	for (let i = 0; i < count; i++) {
		n = (n * 1103515245 + 12345) >>> 0;
		const word = lexicon[n % lexicon.length];
		if (word) out.push(word);
	}
	return out.join(" ");
}

export function fixtureDocument(opts: {
	roles: number;
	bullets?: number;
	bulletWords?: number;
	paperSize?: "letter" | "a4";
	leading?: "tight" | "normal" | "open";
	face?: ResumeDocument["design"]["typography"]["face"];
}): ResumeDocument {
	const bullets = opts.bullets ?? 3;
	const bulletWords = opts.bulletWords ?? 28;
	const design = defaultDesign(opts.face ?? "times");
	if (opts.paperSize) design.paperSize = opts.paperSize;
	if (opts.leading) design.typography.leading = opts.leading;
	return {
		design,
		headline: "Staff engineer",
		summary: words(40, "summary"),
		contact: {
			fullName: "Ada Lovelace",
			email: "ada@example.com",
			phone: "555-0100",
			city: "London",
			links: [],
		},
		experience: Array.from({ length: opts.roles }, (_, index) => ({
			roleId: `role-${index + 1}`,
			employer: `Employer ${index + 1}`,
			title: `Title ${index + 1}`,
			location: "London",
			startDate: `${2010 + index}-01`,
			endDate: `${2012 + index}-06`,
			bullets: Array.from({ length: bullets }, (__, bullet) => ({
				id: `b-${index + 1}-${bullet + 1}`,
				text: words(bulletWords, `${index}-${bullet}`),
				evidenceIds: [`e-${index + 1}-${bullet + 1}`],
			})),
			skillsUsed: ["Rust", "Postgres"].slice(0, 2),
		})),
		education: [
			{
				id: "edu-1",
				institution: "University of London",
				degree: "BSc",
				field: "Mathematics",
				startDate: "2006-09",
				endDate: "2009-06",
			},
		],
		projects: [],
		publications: [],
		certifications: [
			{
				id: "cert-1",
				name: "Chartered Engineer",
				issuer: "IET",
				date: "2014-03",
			},
		],
		skills: ["Rust", "Postgres", "Distributed systems"],
	};
}

function serialize(doc: ResumeDocument) {
	const result = paginate(doc, doc.design, BUNDLED_METRICS);
	return result.pages.map((page) =>
		page.blocks.map((block) => ({
			kind: block.kind,
			text: block.text ?? "",
			y: block.y,
			size: block.sizePt,
			weight: block.weight,
		})),
	);
}

function assertRoleHeaderNotLast(doc: ResumeDocument) {
	const result = paginate(doc, doc.design, BUNDLED_METRICS);
	for (const page of result.pages) {
		const texts = page.blocks.filter((block) => block.text);
		const last = texts.at(-1);
		if (!last?.sourceId) continue;
		const role = doc.experience.find((item) => item.roleId === last.sourceId);
		if (!role) continue;
		if (last.text !== `${role.title}, ${role.employer}`) continue;
		const hasBullet = page.blocks.some((block) =>
			role.bullets.some((bullet) => bullet.id === block.sourceId),
		);
		expect(hasBullet).toBe(true);
	}
}

function assertNoStrandedBulletLines(doc: ResumeDocument) {
	const result = paginate(doc, doc.design, BUNDLED_METRICS);
	for (const role of doc.experience) {
		for (const bullet of role.bullets) {
			const lines = result.pages.flatMap((page) =>
				page.blocks.filter((block) => block.sourceId === bullet.id),
			);
			if (lines.length < 2) continue;
			const byPage = new Map<number, number>();
			for (const line of lines) {
				byPage.set(line.page, (byPage.get(line.page) ?? 0) + 1);
			}
			for (const count of byPage.values()) {
				expect(count).not.toBe(1);
			}
		}
	}
}

/**
 * What a run says on the page. A small-capital label keeps its own casing in
 * the block list and is drawn as capitals, so this is what a reader sees.
 */
function drawnText(block: { text?: string; smallCaps?: boolean }): string {
	const text = block.text ?? "";
	return block.smallCaps ? text.toUpperCase() : text;
}

/**
 * A run is drawn with its baseline `sizePt` below its y, unless it was set to
 * share a row with a larger run and carries that row's baseline instead.
 */
function baselineOf(block: { y: number; sizePt: number; baseline?: number }) {
	return block.y + (block.baseline ?? block.sizePt);
}

/** How far the deepest descender of a run falls below its own top. */
function descenderOf(block: {
	y: number;
	sizePt: number;
	face: ResumeDocument["design"]["typography"]["face"];
	weight: 400 | 600;
}) {
	const pair = facePair(BUNDLED_METRICS, block.face);
	const metrics = block.weight === 600 ? pair.bold : pair.regular;
	return (
		baselineOf(block) +
		(Math.abs(metrics.descent) / metrics.unitsPerEm) * block.sizePt
	);
}

describe("metrics", () => {
	test("Times and Arial widths match Standard-14 AFM", () => {
		expect(BUNDLED_METRICS.times.regular.widths["65"]).toBe(722);
		expect(BUNDLED_METRICS.times.regular.widths["32"]).toBe(250);
		expect(BUNDLED_METRICS.arial.regular.widths["65"]).toBe(667);
		expect(BUNDLED_METRICS.times.regular.ascent).toBe(683);
		expect(BUNDLED_METRICS.times.regular.descent).toBe(-217);
		expect(BUNDLED_METRICS.times.regular.sourceHash).toHaveLength(64);
	});
});

describe("wrapText", () => {
	test("applies winAnsi once and wraps on metrics width", () => {
		expect(toWinAnsi("It’s a “test”—ok")).toBe('It\'s a "test"–ok');
		const metrics = BUNDLED_METRICS.times.regular;
		const lines = wrapText(
			"Designed the platform across four regions",
			metrics,
			10.5,
			120,
		);
		expect(lines.length).toBeGreaterThan(1);
		for (const line of lines) {
			expect(widthOfText(line, metrics, 10.5)).toBeLessThanOrEqual(120 + 0.01);
		}
	});
});

describe("paginate", () => {
	test("returns a stable page count and break positions", () => {
		const doc = fixtureDocument({ roles: 4, bullets: 4, bulletWords: 32 });
		const first = paginate(doc, doc.design, BUNDLED_METRICS);
		const second = paginate(doc, doc.design, BUNDLED_METRICS);
		expect(first.pages.length).toBe(second.pages.length);
		expect(serialize(doc)).toEqual(serialize(doc));
		expect(serialize(doc)).toMatchSnapshot();
	});

	test("a role still missing its title reads as a line, not a comma", () => {
		const doc = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 8 });
		const role = doc.experience[0];
		if (!role) throw new Error("fixture lost its role");
		role.title = "";
		const texts = paginate(doc, doc.design, BUNDLED_METRICS)
			.pages.flatMap((page) => page.blocks.map((block) => block.text ?? ""))
			.filter(Boolean);
		expect(texts.some((text) => text.startsWith("Employer 1"))).toBe(true);
		expect(texts.some((text) => text.startsWith(","))).toBe(false);
	});

	const sizes = [1, 3, 6, 9, 12] as const;
	for (const roles of sizes) {
		test(`${roles} role(s): headers stay with bullets and no orphan lines`, () => {
			const doc = fixtureDocument({
				roles,
				bullets: 4,
				bulletWords: 36,
			});
			const result = paginate(doc, doc.design, BUNDLED_METRICS);
			expect(result.pages.length).toBeGreaterThan(0);
			assertRoleHeaderNotLast(doc);
			assertNoStrandedBulletLines(doc);
		});
	}

	test("Letter and A4 produce different breaks on a long resume", () => {
		const letter = fixtureDocument({
			roles: 8,
			bullets: 4,
			bulletWords: 34,
			paperSize: "letter",
		});
		const a4 = fixtureDocument({
			roles: 8,
			bullets: 4,
			bulletWords: 34,
			paperSize: "a4",
		});
		const letterPages = paginate(letter, letter.design, BUNDLED_METRICS);
		const a4Pages = paginate(a4, a4.design, BUNDLED_METRICS);
		expect(serialize(letter)).not.toEqual(serialize(a4));
		expect(letterPages.pages[0]?.blocks.length).not.toBe(
			a4Pages.pages[0]?.blocks.length,
		);
	});

	test("fits / tight / spills react to length and max pages", () => {
		const short = fixtureDocument({ roles: 1, bullets: 2, bulletWords: 12 });
		const shortFit = paginate(short, short.design, BUNDLED_METRICS);
		expect(
			shortFit.fit.status === "fits" || shortFit.fit.status === "tight",
		).toBe(true);

		const long = fixtureDocument({ roles: 12, bullets: 5, bulletWords: 40 });
		const spilled = paginate(long, long.design, BUNDLED_METRICS);
		expect(spilled.pages.length).toBeGreaterThan(2);
		expect(
			spilled.fit.status === "spills" || spilled.fit.status === "stranded",
		).toBe(true);
		expect(spilled.fit.culprits.length).toBeGreaterThan(0);
	});
});

function contentTokens(doc: ResumeDocument, template: TemplateId): string[] {
	const design = applyTemplate(doc.design, template);
	const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
	const tokens: string[] = [];
	for (const page of result.pages) {
		for (const block of page.blocks) {
			if (!block.text || isLayoutChrome(block.text)) continue;
			const stripped = block.text
				.replace(/^\s*[-•]\s*/, "")
				.replace(/^(Technical|Tools|Methodologies|Languages):\s+/, "");
			for (const word of stripped.split(/\s+/).filter(Boolean)) {
				// A year range is set in parentheses; the years are the content.
				tokens.push(word.replace(/^\((.*)\)$/, "$1").replace(/[.,;:]+$/g, ""));
			}
		}
	}
	return tokens;
}

function documentTokens(doc: ResumeDocument): Set<string> {
	const parts = [
		doc.contact.fullName,
		doc.headline,
		doc.summary ?? "",
		doc.contact.email,
		doc.contact.phone ?? "",
		doc.contact.city ?? "",
		...doc.experience.flatMap((role) => [
			role.title,
			role.employer,
			role.location ?? "",
			role.startDate,
			formatYearMonthRange(role.startDate, role.endDate),
			role.endDate ?? "Present",
			...role.bullets.map((bullet) => bullet.text),
			...role.skillsUsed,
		]),
		...doc.education.flatMap((item) => [
			item.degree ?? "",
			item.field ?? "",
			item.institution,
			item.startDate ?? "",
			item.endDate ?? "",
			formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
			formatYearRange(item.startDate, item.endDate),
			"in",
		]),
		...doc.projects.flatMap((item) => [
			item.name,
			item.description ?? "",
			item.url ?? "",
			displayUrl(item.url),
			item.startDate ?? "",
			item.endDate ?? "",
			formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
		]),
		...doc.certifications.flatMap((item) => [
			item.name,
			item.issuer ?? "",
			item.date ?? "",
		]),
		...doc.skills,
		"Skills",
		"used:",
		"|",
		"-",
		"–",
	];
	const tokens = new Set<string>();
	for (const part of parts) {
		for (const word of toWinAnsi(part).split(/\s+/).filter(Boolean)) {
			tokens.add(word.replace(/[.,;:]+$/g, ""));
		}
	}
	return tokens;
}

describe("templates", () => {
	test("every template is a rearrangement of the same document words", () => {
		const doc = fixtureDocument({ roles: 3, bullets: 3, bulletWords: 20 });
		const allowed = documentTokens(doc);
		for (const template of TEMPLATE_ORDER) {
			for (const token of contentTokens(doc, template)) {
				expect(allowed.has(token)).toBe(true);
			}
			const design = applyTemplate(doc.design, template);
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			const text = result.pages
				.flatMap((page) => page.blocks.map((block) => block.text ?? ""))
				.join("\n");
			expect(text).toContain("Ada Lovelace");
			expect(text).toContain("Title 1");
			expect(text).toContain("Employer 1");
			// The page dates in months, not in the form the record stores.
			expect(text).toContain("Jan 2010");
			expect(text).toContain("Rust");
		}
	});

	/*
	 * A template is a way of setting the page, not a way of editing it. Condensed
	 * entries put the whole head of a role on one line, and once dropped the
	 * bullets with it -- which left the reader three job titles and no evidence.
	 */
	test("no template drops what a role says it did", () => {
		const doc = fixtureDocument({ roles: 3, bullets: 3, bulletWords: 20 });
		const wanted = doc.experience.flatMap((role) =>
			role.bullets.map((bullet) => bullet.id),
		);
		for (const template of TEMPLATE_ORDER) {
			const design = applyTemplate(doc.design, template);
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			const drawn = new Set(
				result.pages.flatMap((page) =>
					page.blocks
						.filter((block) => block.kind === "text" && block.text)
						.map((block) => block.sourceId),
				),
			);
			for (const id of wanted) {
				expect([template, id, drawn.has(id)]).toEqual([template, id, true]);
			}
		}
	});

	/*
	 * A section label opens the entries under it, so it has to read louder than
	 * they do. The plain label was pinned at 10pt while a joined entry title was
	 * set at 11, which put "EXPERIENCE" below the job titles it introduced.
	 */
	test("a section label is set above the entry titles under it", () => {
		const doc = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 18 });
		for (const template of TEMPLATE_ORDER) {
			const design = applyTemplate(doc.design, template);
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			const bold = result.pages
				.flatMap((page) => page.blocks)
				.filter((block) => block.kind === "text" && block.weight === 600);
			// A label carries no source: it is the page speaking, not the writer.
			const labels = bold.filter((block) => !block.sourceId);
			// The name is set as a masthead, and a skills group's label runs inline.
			const titles = bold.filter(
				(block) =>
					block.sourceId &&
					block.sourceId !== "contact" &&
					block.sourceId !== "skills",
			);
			if (labels.length === 0 || titles.length === 0) continue;
			// Small capitals are drawn at a share of their own size, and that is
			// the size a reader compares against.
			const drawn = (block: (typeof bold)[number]) =>
				block.smallCaps ? block.sizePt * SMALL_CAPS : block.sizePt;
			const quietestLabel = Math.min(...labels.map(drawn));
			const loudestTitle = Math.max(...titles.map(drawn));
			expect([template, quietestLabel > loudestTitle]).toEqual([template, true]);
		}
	});

	/*
	 * A title and the date opposite it are one line, and a line has one baseline.
	 * They were emitted at the same y and drawn each at its own size, so an 11pt
	 * title and a 9pt date sat two points apart on what reads as a single row.
	 */
	test("runs sharing a row share a baseline", () => {
		const doc = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 18 });
		doc.projects = [
			{
				id: "proj-1",
				name: "Difference Engine",
				description: "A mill and a store, in brass.",
				url: "https://example.com/mill",
				startDate: "2008-01",
				endDate: "2009-04",
			},
		];
		for (const template of TEMPLATE_ORDER) {
			const design = applyTemplate(doc.design, template);
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			for (const page of result.pages) {
				const rows = new Map<string, typeof page.blocks>();
				for (const block of page.blocks) {
					if (block.kind !== "text" || !block.text) continue;
					const key = String(block.y);
					rows.set(key, [...(rows.get(key) ?? []), block]);
				}
				for (const [y, row] of rows) {
					if (row.length < 2) continue;
					const baselines = new Set(row.map(baselineOf));
					expect([template, y, baselines.size]).toEqual([template, y, 1]);
				}
			}
		}
	});

	/*
	 * The engine does not hyphenate, so a justified line over this measure could
	 * be asked to more than double its word spaces to reach the margin. A river
	 * that wide reads as a fault in the page, and a page half justified and half
	 * ragged reads as two faults.
	 */
	test("a justified line never opens a river, and none is set alone", () => {
		for (const roles of [1, 3, 6] as const) {
			const doc = fixtureDocument({ roles, bullets: 3, bulletWords: 26 });
			const design = applyTemplate(doc.design, "standard");
			expect(TEMPLATE_REGISTRY.standard.body).toBe("justified");
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			const body = result.pages
				.flatMap((page) => page.blocks)
				.filter((block) => block.kind === "text" && block.text);
			const pair = facePair(BUNDLED_METRICS, design.typography.face);
			for (const block of body.filter((item) => item.justify)) {
				const metrics = block.weight === 600 ? pair.bold : pair.regular;
				const gaps = (block.text ?? "").split(" ").filter(Boolean).length - 1;
				const slack =
					block.width - widthOfText(block.text ?? "", metrics, block.sizePt);
				const spaceWidth = widthOfText(" ", metrics, block.sizePt);
				if (gaps < 1 || slack <= 0) continue;
				expect(slack / gaps / spaceWidth).toBeLessThanOrEqual(
					MAX_JUSTIFY_STRETCH,
				);
			}
		}
	});

	/*
	 * A last page holding a sliver of the document is an orphan whether the
	 * sliver runs to four lines or to nine, and the old count under five called
	 * a seven-line trailing page a healthy fit.
	 */
	test("a barely-filled last page reads as stranded, not as a fit", () => {
		const doc = fixtureDocument({ roles: 4, bullets: 2, bulletWords: 26 });
		const result = paginate(doc, doc.design, BUNDLED_METRICS);
		expect(result.pages.length).toBeGreaterThan(1);
		expect(result.fit.status).toBe("stranded");

		const usable = PAGE_GEOMETRY[doc.design.paperSize].height - PAGE_MARGIN_Y * 2;
		const last = result.pages.at(-1)?.blocks ?? [];
		const fill =
			Math.max(
				PAGE_MARGIN_Y,
				...last
					.filter((block) => block.kind === "text")
					.map((block) => block.y + block.height),
			) - PAGE_MARGIN_Y;
		expect(fill).toBeLessThan(usable * STRANDED_SHARE);
	});

	test("a stranded page is offered a setting that settles it", () => {
		const doc = fixtureDocument({ roles: 4, bullets: 2, bulletWords: 26 });
		expect(paginate(doc, doc.design, BUNDLED_METRICS).fit.status).toBe(
			"stranded",
		);

		const remedy = suggestFit(doc, doc.design, BUNDLED_METRICS);
		if (!remedy) throw new Error("no remedy offered for a stranded page");
		const settled = paginate(doc, remedy.design, BUNDLED_METRICS);
		expect(settled.fit.status === "fits" || settled.fit.status === "tight").toBe(
			true,
		);
		// It offers a setting, not a rewrite: the words on the page are the same.
		expect(remedy.design.template).toBe(doc.design.template);
		expect(remedy.design.sections).toEqual(doc.design.sections);
		expect(remedy.label.length).toBeGreaterThan(0);

		// A page that already sits is left alone.
		const easy = fixtureDocument({ roles: 1, bullets: 2, bulletWords: 20 });
		expect(suggestFit(easy, easy.design, BUNDLED_METRICS)).toBeNull();
	});

	test("no template stacks a line on top of the one above it", () => {
		const doc = fixtureDocument({ roles: 3, bullets: 3, bulletWords: 20 });
		for (const template of TEMPLATE_ORDER) {
			const design = applyTemplate(doc.design, template);
			const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
			for (const page of result.pages) {
				const columns = new Map<number, typeof page.blocks>();
				for (const block of page.blocks) {
					if (block.kind === "rect" || block.kind === "rule") continue;
					const column = columns.get(block.x) ?? [];
					column.push(block);
					columns.set(block.x, column);
				}
				for (const column of columns.values()) {
					const sorted = [...column].sort((a, b) => a.y - b.y);
					for (let i = 1; i < sorted.length; i++) {
						const above = sorted[i - 1];
						const below = sorted[i];
						if (!above || !below) continue;
						expect(below.y).toBeGreaterThanOrEqual(baselineOf(above));
					}
				}
			}
		}
	});

	test("a section rule hangs below its heading, never through it", () => {
		const doc = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 16 });
		let seen = 0;
		for (const template of TEMPLATE_ORDER) {
			const base = applyTemplate(doc.design, template);
			// Title case is the demanding one: "Summary" descends, "SUMMARY" does not.
			for (const headingCase of ["caps", "title"] as const) {
				const design = {
					...base,
					typography: { ...base.typography, headingCase },
				};
				const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
				for (const page of result.pages) {
					page.blocks.forEach((block, index) => {
						if (block.kind !== "rule") return;
						const heading = page.blocks
							.slice(0, index)
							.reverse()
							.find((item) => item.kind === "text");
						if (!heading) return;
						seen += 1;
						// Below the baseline is not enough: "Summary" has a descender, and
						// the rule sits close enough now that it would strike through it.
						expect(block.y).toBeGreaterThan(descenderOf(heading));
					});
				}
			}
		}
		expect(seen).toBeGreaterThan(0);
	});

	test("sidebar places rail sections on a second x origin", () => {
		const doc = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 16 });
		const design = applyTemplate(doc.design, "sidebar");
		const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
		const columns = columnGeometry(design.paperSize, TEMPLATE_REGISTRY.sidebar);
		const xs = new Set(
			result.pages[0]?.blocks
				.filter((block) => block.kind !== "rect")
				.map((block) => Math.round(block.x)) ?? [],
		);
		expect(xs.has(Math.round(columns.main.x))).toBe(true);
		expect(columns.side).not.toBeNull();
		if (columns.side) {
			expect(xs.has(Math.round(columns.side.x))).toBe(true);
		}
	});

	test("right-aligned dates sit on the role title line", () => {
		const doc = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 8 });
		const design = applyTemplate(doc.design, "compact");
		const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
		const title = result.pages[0]?.blocks.find(
			(block) => block.text === "Title 1, Employer 1",
		);
		const date = result.pages[0]?.blocks.find((block) =>
			block.text?.startsWith("Jan 2010"),
		);
		expect(title).toBeDefined();
		expect(date).toBeDefined();
		if (title && date) {
			expect(date.y).toBe(title.y);
			expect(date.x).toBeGreaterThan(title.x);
		}
	});

	test("banner emits a filled band behind the header", () => {
		const doc = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 12 });
		const design = applyTemplate(doc.design, "banner");
		const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
		const band = result.pages[0]?.blocks.find((block) => block.kind === "rect");
		expect(band).toBeDefined();
		const name = result.pages[0]?.blocks.find(
			(block) => block.text === "Ada Lovelace",
		);
		expect(name).toBeDefined();
		if (band && name) {
			expect(name.y).toBeGreaterThan(band.y);
			expect(name.y).toBeLessThan(band.y + band.height);
		}
	});

	test("academic prints page numbers and leaves education before experience", () => {
		const doc = fixtureDocument({ roles: 8, bullets: 4, bulletWords: 28 });
		const design = applyTemplate(doc.design, "academic");
		expect(design.sections[1]).toBe("education");
		const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
		expect(result.pages.length).toBeGreaterThan(1);
		const first = result.pages[0]?.blocks.find(
			(block) => block.text === "1" && !block.sourceId,
		);
		expect(first).toBeDefined();
		const texts =
			result.pages[0]?.blocks
				.map((block) => block.text ?? "")
				.filter(Boolean) ?? [];
		expect(texts.indexOf("EDUCATION")).toBeLessThan(
			texts.indexOf("EXPERIENCE"),
		);
	});

	test("hiding and reordering sections is reflected in the block list", () => {
		const doc = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 12 });
		const hidden = {
			...doc.design,
			sections: ["experience", "skills"] as const,
		};
		const hiddenResult = paginate(
			{ ...doc, design: { ...doc.design, sections: [...hidden.sections] } },
			{ ...doc.design, sections: [...hidden.sections] },
			BUNDLED_METRICS,
		);
		const hiddenText = hiddenResult.pages
			.flatMap((page) => page.blocks.map(drawnText))
			.join("\n");
		expect(hiddenText).toContain("EXPERIENCE");
		expect(hiddenText).toContain("SKILLS");
		expect(hiddenText).not.toContain("EDUCATION");
		expect(hiddenText).not.toContain("CERTIFICATIONS");

		const reordered = {
			...doc.design,
			sections: [
				"skills",
				"experience",
				"education",
			] as ResumeDocument["design"]["sections"],
		};
		const reorderedResult = paginate(
			{ ...doc, design: reordered },
			reordered,
			BUNDLED_METRICS,
		);
		const texts =
			reorderedResult.pages[0]?.blocks
				.map(drawnText)
				.filter((text) => text === "SKILLS" || text === "EXPERIENCE") ?? [];
		expect(texts[0]).toBe("SKILLS");
		expect(texts[1]).toBe("EXPERIENCE");
	});

	test("projects render after experience and sit in the sidebar rail", () => {
		const doc = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 8 });
		doc.projects = [
			{
				id: "proj-1",
				name: "Analytical Engine",
				description: "A mechanical general-purpose computer.",
				url: "https://example.com/engine",
				startDate: "1842-01",
				endDate: "1843-12",
			},
		];
		const design = applyTemplate(doc.design, "sidebar");
		const result = paginate({ ...doc, design }, design, BUNDLED_METRICS);
		const texts =
			result.pages[0]?.blocks
				.map((block) => block.text ?? "")
				.filter(Boolean) ?? [];
		expect(texts).toContain("PROJECTS");
		expect(texts).toContain("Analytical Engine");
		expect(texts.join(" ")).toContain("A mechanical general-purpose");
		expect(texts.join(" ")).toContain("computer.");
		const columns = columnGeometry(design.paperSize, TEMPLATE_REGISTRY.sidebar);
		const project = result.pages[0]?.blocks.find(
			(block) => block.text === "Analytical Engine",
		);
		expect(project).toBeDefined();
		expect(columns.side).not.toBeNull();
		if (project && columns.side) {
			expect(Math.round(project.x)).toBe(Math.round(columns.side.x));
		}
	});

	test("sizeRange clamps the body size into the template's window", () => {
		const doc = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 8 });
		doc.design.typography.sizePt = 12;
		const compact = applyTemplate(doc.design, "compact");
		expect(compact.typography.sizePt).toBe(10.5);
		const result = paginate(
			{ ...doc, design: compact },
			compact,
			BUNDLED_METRICS,
		);
		const bulletId = doc.experience[0]?.bullets[0]?.id;
		const body = result.pages[0]?.blocks.find(
			(block) => block.kind === "text" && block.sourceId === bulletId,
		);
		expect(body).toBeDefined();
		expect(body?.sizePt).toBeLessThanOrEqual(10.5);
	});
});
