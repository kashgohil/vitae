import { describe, expect, test } from "bun:test";
import { extractText } from "unpdf";

import { BUNDLED_METRICS } from "#/shared/metrics";
import { paginate } from "#/shared/paginate";
import { fixtureDocument } from "#/shared/paginate.test";

import { parsePdf } from "./parse";
import { renderPdf } from "./pdf";

async function pageTexts(bytes: Uint8Array): Promise<string[]> {
	const { text } = await extractText(Uint8Array.from(bytes), {
		mergePages: false,
	});
	const pages = Array.isArray(text) ? text : [text];
	return pages.map((page) =>
		page
			.split(/\n+/)
			.map((line) => line.trim())
			.filter(Boolean)
			.join("\n"),
	);
}

function pageFromBlocks(blocks: { text?: string }[]): string {
	return blocks
		.map((block) => block.text?.trim())
		.filter((text): text is string => Boolean(text))
		.join("\n");
}

describe("renderPdf fidelity", () => {
	const sizes = [1, 3, 6, 9, 12] as const;

	for (const roles of sizes) {
		test(`${roles} role(s): PDF text matches paginate blocks and parse`, async () => {
			const doc = fixtureDocument({
				roles,
				bullets: 3,
				bulletWords: 24,
			});
			const laidOut = paginate(doc, doc.design, BUNDLED_METRICS);
			const bytes = await renderPdf(doc);
			const extracted = await pageTexts(bytes);

			expect(extracted.length).toBe(laidOut.pages.length);
			for (let i = 0; i < laidOut.pages.length; i++) {
				const page = laidOut.pages[i];
				if (!page) continue;
				expect(extracted[i]).toBe(pageFromBlocks(page.blocks));
			}

			const parsed = await parsePdf(bytes);
			expect(parsed.extracted.name).toBe("Ada Lovelace");
			expect(parsed.extracted.titles).toContain("Title 1");
			expect(parsed.extracted.dates.length).toBeGreaterThan(0);
			expect(parsed.extracted.skills).toEqual(
				expect.arrayContaining(["Rust", "Postgres", "Distributed systems"]),
			);
		});
	}

	test("A4 PDF uses the A4 page box", async () => {
		const doc = fixtureDocument({
			roles: 2,
			paperSize: "a4",
		});
		const bytes = await renderPdf(doc);
		const { PDFDocument } = await import("pdf-lib");
		const pdf = await PDFDocument.load(bytes);
		const page = pdf.getPage(0);
		expect(page.getWidth()).toBeCloseTo(595.28, 1);
		expect(page.getHeight()).toBeCloseTo(841.89, 1);
	});
});
