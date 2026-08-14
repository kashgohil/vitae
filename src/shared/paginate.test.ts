import { describe, expect, test } from "bun:test";

import { BUNDLED_METRICS } from "./metrics";
import { paginate, toWinAnsi, widthOfText, wrapText } from "./paginate";
import { defaultDesign } from "./schema/design";
import type { ResumeDocument } from "./schema/document";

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
	face?: "times" | "arial";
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
		expect(toWinAnsi("It’s a “test”—ok")).toBe('It\'s a "test"-ok');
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
