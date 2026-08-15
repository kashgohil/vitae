import { describe, expect, test } from "bun:test";
import { extractText } from "unpdf";
import { FACE_ORDER } from "#/shared/faces";
import { BUNDLED_METRICS } from "#/shared/metrics";
import { paginate } from "#/shared/paginate";
import { fixtureDocument } from "#/shared/paginate.test";
import type { TemplateId } from "#/shared/schema/template";
import { applyTemplate, TEMPLATE_ORDER } from "#/shared/templates";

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

/**
 * What the page says, read the way a reader reads it: runs the engine set on
 * one baseline are one line, and a small-capital label is the capitals it is
 * drawn as. Extraction cannot see the block list, only the marks on the page.
 */
function pageFromBlocks(
	blocks: { text?: string; y?: number; smallCaps?: boolean }[],
): string {
	const lines: string[] = [];
	let lastY: number | null = null;
	for (const block of blocks) {
		const text = block.smallCaps
			? (block.text ?? "").toUpperCase()
			: (block.text ?? "").trim();
		if (!text.trim()) continue;
		if (lastY !== null && block.y === lastY) {
			lines[lines.length - 1] = `${lines.at(-1)} ${text}`;
			continue;
		}
		lines.push(text);
		lastY = block.y ?? null;
	}
	return lines.join("\n");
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

	for (const template of TEMPLATE_ORDER) {
		test(`${template}: PDF page count and text match paginate`, async () => {
			const base = fixtureDocument({
				roles: 3,
				bullets: 3,
				bulletWords: 20,
			});
			const design = applyTemplate(base.design, template as TemplateId);
			const doc = { ...base, design };
			const laidOut = paginate(doc, design, BUNDLED_METRICS);
			const bytes = await renderPdf(doc);
			const extracted = await pageTexts(bytes);
			expect(extracted.length).toBe(laidOut.pages.length);
			for (let i = 0; i < laidOut.pages.length; i++) {
				const page = laidOut.pages[i];
				if (!page) continue;
				const extractedPage = extracted[i] ?? "";
				const fromBlocks = pageFromBlocks(page.blocks);
				if (
					template === "standard" ||
					template === "banner" ||
					template === "executive"
				) {
					expect(extractedPage).toBe(fromBlocks);
					continue;
				}
				for (const line of fromBlocks.split("\n")) {
					expect(extractedPage.replace(/\s+/g, " ")).toContain(
						line.replace(/\s+/g, " "),
					);
				}
			}
			const parsed = await parsePdf(bytes);
			expect(parsed.extracted.name).toBe("Ada Lovelace");
			expect(parsed.extracted.titles).toContain("Title 1");
		});
	}

	for (const face of FACE_ORDER) {
		test(`${face}: PDF text matches paginate and parses`, async () => {
			const doc = fixtureDocument({
				roles: 2,
				bullets: 2,
				bulletWords: 16,
				face,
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

	test("Editorial face PDF stays under 100KB (subsetting)", async () => {
		const doc = fixtureDocument({
			roles: 3,
			bullets: 3,
			bulletWords: 20,
			face: "eb-garamond",
		});
		const bytes = await renderPdf(doc);
		expect(bytes.byteLength).toBeLessThan(100 * 1024);
	});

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
