import { describe, expect, test } from "bun:test";

import { FACE_ORDER, FACE_REGISTRY, resolveDocxFont } from "./faces";
import { BUNDLED_METRICS, baselineLineHeight, facePair } from "./metrics";
import { defaultDesign } from "./schema/design";
import {
	applyFace,
	applyTemplate,
	clampTypographySize,
	typographySizeRange,
} from "./templates";

describe("face registry", () => {
	test("every ResumeFace has a registry entry", () => {
		for (const id of FACE_ORDER) {
			expect(FACE_REGISTRY[id].id).toBe(id);
			expect(FACE_REGISTRY[id].docxName.length).toBeGreaterThan(0);
			expect(FACE_REGISTRY[id].sizeRange[0]).toBeLessThanOrEqual(
				FACE_REGISTRY[id].sizeRange[1],
			);
		}
	});

	test("editorial faces default to a system Word fallback", () => {
		const choice = resolveDocxFont({
			face: "eb-garamond",
			sizePt: 11,
			leading: "normal",
			headingCase: "caps",
		});
		expect(choice.primary).toBe("EB Garamond");
		expect(choice.fallback).toBe("Georgia");
		expect(choice.flattened).toBe(false);
	});

	test("docxFallback flattens the Word name", () => {
		const choice = resolveDocxFont({
			face: "eb-garamond",
			sizePt: 11,
			leading: "normal",
			headingCase: "caps",
			docxFallback: "georgia",
		});
		expect(choice.primary).toBe("Georgia");
		expect(choice.fallback).toBeNull();
		expect(choice.flattened).toBe(true);
	});

	test("size clamp is the intersection of template and face ranges", () => {
		expect(typographySizeRange("compact", "eb-garamond")).toEqual([10.5, 10.5]);
		expect(clampTypographySize(12, "compact", "eb-garamond")).toBe(10.5);
		expect(typographySizeRange("executive", "verdana")).toEqual([10.5, 11]);
	});

	test("applyFace clamps and clears a previous flatten", () => {
		const design = applyFace(
			{
				...defaultDesign("newsreader"),
				typography: {
					face: "newsreader",
					sizePt: 10,
					leading: "normal",
					headingCase: "caps",
					docxFallback: "georgia",
				},
			},
			"eb-garamond",
		);
		expect(design.typography.face).toBe("eb-garamond");
		expect(design.typography.docxFallback).toBeUndefined();
		expect(design.typography.sizePt).toBeGreaterThanOrEqual(10.5);
	});

	test("applyTemplate still clamps into the template window", () => {
		const compact = applyTemplate(
			{
				...defaultDesign(),
				typography: {
					face: "times",
					sizePt: 12,
					leading: "normal",
					headingCase: "caps",
				},
			},
			"compact",
		);
		expect(compact.typography.sizePt).toBe(10.5);
	});
});

describe("preview line box", () => {
	test("every face lands its baseline where the PDF draws it", () => {
		for (const face of FACE_ORDER) {
			const pair = facePair(BUNDLED_METRICS, face);
			for (const metrics of [pair.regular, pair.bold]) {
				const size = 10.5;
				const line = baselineLineHeight(metrics, size);
				const ascent = metrics.ascent / metrics.unitsPerEm;
				const descent = Math.abs(metrics.descent) / metrics.unitsPerEm;
				// How a browser places the baseline in a one-line box.
				const baseline = (line - (ascent + descent) * size) / 2 + ascent * size;
				expect(baseline).toBeCloseTo(size, 6);
				// The baseline sits a full size down, so the box holds the type.
				expect(line).toBeGreaterThan(size);
			}
		}
	});
});
