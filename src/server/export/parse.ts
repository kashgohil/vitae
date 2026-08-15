import { extractText } from "unpdf";

import type { ParseHealth } from "#/shared";

const emailRe = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
/** A month, written either way a page may carry it: "2019-04" or "Apr 2019". */
const MONTH = String.raw`(?:\d{4}-(?:0[1-9]|1[0-2])|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4})`;
const dateRe = new RegExp(MONTH, "g");
/** The dates an entry closes its title row with: "Apr 2019 – Present". */
const rangeRe = new RegExp(
	String.raw`\s+${MONTH}\s*[-–—]\s*(?:${MONTH}|Present)$`,
);

/** A line inside an entry rather than the head of one. */
function isEntryBody(line: string): boolean {
	return (
		/^[-–—•]/.test(line) ||
		line.startsWith("Skills used") ||
		new RegExp(`^${MONTH}\\b`).test(line)
	);
}

function firstLineName(line: string): string | null {
	const trimmed = line.trim();
	if (!trimmed) return null;
	const cut = trimmed.search(emailRe);
	if (cut > 0) {
		return (
			trimmed
				.slice(0, cut)
				.replace(/[|·•]\s*$/, "")
				.trim() || trimmed
		);
	}
	return trimmed;
}

function sectionAfter(text: string, heading: string): string {
	const start = text.search(new RegExp(`^${heading}\\s*$`, "im"));
	if (start < 0) return "";
	const rest = text.slice(start + heading.length);
	const next = rest.search(
		/^(Experience|Education|Certifications|Skills)\s*$/im,
	);
	return (next >= 0 ? rest.slice(0, next) : rest).trim();
}

export function parseResumeText(body: string): ParseHealth {
	const issues: string[] = [];
	if (!body.trim()) {
		return {
			ok: false,
			extracted: {
				name: null,
				email: null,
				titles: [],
				employers: [],
				dates: [],
				skills: [],
			},
			issues: ["PDF has no extractable text. Parsers will store nothing."],
		};
	}

	const lines = body
		.split(/\n+/)
		.map((line) => line.trim())
		.filter(Boolean);
	const name = firstLineName(lines[0] ?? "");
	const email = body.match(emailRe)?.[0] ?? null;
	const dates = [...body.matchAll(dateRe)].map((match) => match[0]);
	const uniqueDates = [...new Set(dates)];

	const experience = sectionAfter(body, "Experience");
	const titles: string[] = [];
	const employers: string[] = [];
	const rows = experience
		.split(/\n+/)
		.map((line) => line.trim())
		.filter(Boolean);
	const claimed = new Set<number>();
	for (const [index, row] of rows.entries()) {
		if (claimed.has(index) || isEntryBody(row)) continue;
		/* A row that ends in its own dates is a title row, and the line under it
		   is the house the work was done in. */
		const dated = row.match(rangeRe);
		if (dated?.index !== undefined) {
			const title = row.slice(0, dated.index).trim();
			if (!title) continue;
			titles.push(title);
			const next = rows[index + 1];
			if (next && !isEntryBody(next) && !rangeRe.test(next)) {
				employers.push(next);
				claimed.add(index + 1);
			}
			continue;
		}
		if (!row.includes(",")) continue;
		const [title, ...rest] = row.split(",");
		if (title) titles.push(title.trim());
		const employer = rest.join(",").trim();
		if (employer) employers.push(employer);
	}

	const skillsLine = sectionAfter(body, "Skills");
	const skills = skillsLine
		.split(/,/)
		.map((skill) => skill.trim())
		.filter(Boolean);

	if (!name) issues.push("Name did not extract from the first line.");
	if (!email) issues.push("Email did not extract.");
	if (uniqueDates.length === 0) issues.push("No dates extracted.");
	if (titles.length === 0)
		issues.push("No job titles extracted from Experience.");
	if (skills.length === 0) issues.push("Skills section did not extract.");

	return {
		ok: issues.length === 0,
		extracted: {
			name,
			email,
			titles,
			employers,
			dates: uniqueDates,
			skills,
		},
		issues,
	};
}

export async function parsePdf(bytes: Uint8Array): Promise<ParseHealth> {
	const copy = Uint8Array.from(bytes);
	const { text } = await extractText(copy, { mergePages: true });
	const body = Array.isArray(text) ? text.join("\n") : text;
	return parseResumeText(body);
}
