import { describe, expect, test } from "bun:test";

import { fuzzyFilter, fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
	test("ranks exact and prefix matches above subsequence matches", () => {
		expect(fuzzyScore("ada", "Ada Lovelace")).toBeGreaterThan(
			fuzzyScore("ada", "Canada"),
		);
		expect(fuzzyScore("prof", "Profile")).toBeGreaterThan(0);
		expect(fuzzyScore("zzz", "Profile")).toBe(0);
	});
});

describe("fuzzyFilter", () => {
	test("returns matching items in score order", () => {
		const items = fuzzyFilter(
			"ex",
			["Profile", "Experience", "Export PDF", "Theme: Dark"],
			(item) => item,
		);
		expect(items[0]).toBe("Experience");
		expect(items).toContain("Export PDF");
		expect(items).not.toContain("Theme: Dark");
	});
});
