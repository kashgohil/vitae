import { describe, expect, test } from "bun:test";

import {
	findSourceLine,
	flagImportText,
	flattenProposal,
	planImportApply,
	rewriteImportText,
	sectionProgress,
} from "./import-review";
import type { ImportProposal } from "./schema/import";

const proposal: ImportProposal = {
	contact: {
		fullName: "Ada Lovelace",
		email: "ada@example.com",
		phone: "+44 20 0000 0000",
	},
	roles: [
		{
			employer: "Analytical Engines",
			title: "Mathematician",
			startDate: "1842-01",
			endDate: null,
			bullets: [
				"Built the first algorithm for the Analytical Engine.",
				"Spearheaded cross-functional synergies to drive impactful outcomes.",
				"Reduced latency by 40%.",
			],
		},
	],
	education: [
		{ institution: "Home study", degree: "Independent", field: "Mathematics" },
	],
	projects: [],
	certifications: [],
	skills: ["Mathematics", "Notes"],
};

const source = `Ada Lovelace
ada@example.com
+44 20 0000 0000

Experience
Mathematician, Analytical Engines
Jan 1842 – Present
- Built the first algorithm for the Analytical Engine.
- Spearheaded cross-functional synergies to drive impactful outcomes.
- Reduced latency by 40%.

Education
Independent, Mathematics, Home study

Skills
Mathematics, Notes`;

describe("findSourceLine", () => {
	test("returns the real source line when the extracted text appears", () => {
		expect(
			findSourceLine(
				source,
				"Built the first algorithm for the Analytical Engine.",
			),
		).toBe("- Built the first algorithm for the Analytical Engine.");
	});

	test("does not invent a source line for text that is not there", () => {
		expect(findSourceLine(source, "Invented quantum computing in 1843")).toBe(
			undefined,
		);
	});
});

describe("flattenProposal", () => {
	test("attaches source lines when they exist and omits them when they do not", () => {
		const items = flattenProposal(proposal, source);
		const named = items.find((item) => item.id === "contact:fullName");
		const bullet = items.find((item) => item.id === "role:0:bullet:0");
		expect(named?.sourceLine).toBe("Ada Lovelace");
		expect(bullet?.sourceLine).toContain("Built the first algorithm");

		const orphan = flattenProposal(
			{
				...proposal,
				contact: { fullName: "Nobody In Particular" },
			},
			source,
		);
		expect(
			orphan.find((item) => item.id === "contact:fullName")?.sourceLine,
		).toBe(undefined);
	});

	test("flags banned verbs and round metrics without a baseline", () => {
		const items = flattenProposal(proposal, source);
		expect(items.find((item) => item.id === "role:0:bullet:1")?.flag?.fix).toBe(
			"rewrite",
		);
		expect(items.find((item) => item.id === "role:0:bullet:2")?.flag?.fix).toBe(
			"baseline",
		);
		expect(flagImportText("Shipped the billing pipeline.")).toBeUndefined();
	});
});

describe("planImportApply", () => {
	test("confirm writes a confirmed fact; skip keeps it unconfirmed; discard drops it", () => {
		const plan = planImportApply(proposal, {
			"contact:fullName": { action: "confirm" },
			"contact:email": { action: "skip" },
			"role:0": { action: "confirm" },
			"role:0:bullet:0": { action: "confirm" },
			"role:0:bullet:1": { action: "discard" },
			"role:0:bullet:2": { action: "skip", baseline: "80ms" },
			"education:0": { action: "skip" },
			"skill:0": { action: "confirm" },
			"skill:1": { action: "discard" },
		});
		expect(plan.contact?.fullName).toBe("Ada Lovelace");
		expect(plan.contact?.email).toBe("ada@example.com");
		expect(plan.roles).toHaveLength(1);
		expect(plan.roles[0]?.bullets).toEqual([
			{
				text: "Built the first algorithm for the Analytical Engine.",
				confirmed: true,
				baseline: undefined,
			},
			{
				text: "Reduced latency by 40%.",
				confirmed: false,
				baseline: "80ms",
			},
		]);
		expect(plan.skills).toEqual(["Mathematics"]);
		expect(plan.education).toHaveLength(1);
	});

	test("missing decisions default to skip so nothing is lost", () => {
		const plan = planImportApply(proposal, {});
		expect(plan.roles[0]?.bullets.every((item) => !item.confirmed)).toBe(true);
		expect(plan.skills).toEqual(["Mathematics", "Notes"]);
	});
});

describe("rewriteImportText", () => {
	test("replaces a banned verb without inventing the rest of the line", () => {
		expect(rewriteImportText("Spearheaded the migration of 40 services.")).toBe(
			"Led the migration of 40 services.",
		);
	});
});

describe("sectionProgress", () => {
	test("counts reviewed rows per section", () => {
		const items = flattenProposal(proposal);
		const progress = sectionProgress(items, {
			"contact:fullName": { action: "confirm" },
			"role:0:bullet:0": { action: "skip" },
		});
		expect(progress.find((item) => item.section === "contact")).toEqual({
			section: "contact",
			done: 1,
			total: 3,
		});
		expect(progress.find((item) => item.section === "experience")?.total).toBe(
			4,
		);
	});
});
