import type { ResumeDocument } from "./schema/document";

const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/** "2024-04" as a reader says it: "Apr 2024". A half-filled date keeps itself. */
export function formatYearMonth(value: string): string {
	const match = value.trim().match(/^(\d{4})-(\d{2})$/);
	if (!match) return value.trim();
	const month = MONTHS[Number(match[2]) - 1];
	return month ? `${month} ${match[1]}` : (match[1] ?? value);
}

export function formatYearMonthRange(
	start: string,
	end: string | null | undefined,
): string {
	const from = formatYearMonth(start);
	const to = end ? formatYearMonth(end) : "Present";
	return from ? `${from} – ${to}` : to;
}

/** A degree is dated in years, not months: "2016–2020". */
export function formatYearRange(
	start: string | null | undefined,
	end: string | null | undefined,
): string {
	const from = start?.slice(0, 4) ?? "";
	const to = end?.slice(0, 4) ?? "";
	if (from && to) return from === to ? from : `${from}–${to}`;
	return from || to;
}

/** A role a writer has only half-filled still reads as a line, not a comma. */
export function roleHeading(role: { title: string; employer: string }): string {
	return [role.title.trim(), role.employer.trim()].filter(Boolean).join(", ");
}

/**
 * A link as a reader would say it out loud. The scheme and the www are how a
 * browser finds the page, not how anyone refers to it, and a resume has one
 * line to spend on the whole address.
 */
export function displayUrl(url: string | null | undefined): string {
	if (!url) return "";
	return url
		.trim()
		.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
		.replace(/^www\./i, "")
		.replace(/\/+$/, "");
}

/**
 * `links: "domain"` is the line as a page sets it -- the address without the
 * scheme, which is how it is read and half the width. The full URL is what a
 * machine reading the plain text wants, so that stays the default.
 */
export function contactLine(
	doc: ResumeDocument,
	opts: { links?: "url" | "domain" } = {},
): string {
	const bits = [
		doc.contact.email,
		doc.contact.phone,
		[doc.contact.city, doc.contact.region, doc.contact.country]
			.filter(Boolean)
			.join(", "),
		...doc.contact.links.map((link) =>
			opts.links === "domain" ? displayUrl(link.url) : link.url,
		),
	].filter(Boolean);
	return bits.join(" | ");
}

export function documentToPlainText(doc: ResumeDocument): string {
	const lines: string[] = [
		doc.contact.fullName,
		doc.headline,
		contactLine(doc),
		"",
	];

	if (doc.experience.length > 0) {
		lines.push("Experience");
		for (const role of doc.experience) {
			lines.push(
				roleHeading(role),
				formatYearMonthRange(role.startDate, role.endDate),
			);
			if (role.location) lines.push(role.location);
			if (role.descriptor) lines.push(role.descriptor);
			for (const bullet of role.bullets) {
				lines.push(`- ${bullet.text}`);
			}
			if (role.skillsUsed.length > 0) {
				lines.push(`Skills used: ${role.skillsUsed.join(", ")}`);
			}
			lines.push("");
		}
	}

	if (doc.education.length > 0) {
		lines.push("Education");
		for (const item of doc.education) {
			const title = [item.degree, item.field, item.institution]
				.filter(Boolean)
				.join(", ");
			lines.push(title);
			if (item.startDate || item.endDate) {
				lines.push(
					formatYearMonthRange(item.startDate ?? "", item.endDate ?? null),
				);
			}
		}
		lines.push("");
	}

	if (doc.publications.length > 0) {
		lines.push("Publications");
		for (const item of doc.publications) {
			lines.push(
				[item.title, item.venue, item.detail].filter(Boolean).join(". "),
			);
		}
		lines.push("");
	}

	if (doc.certifications.length > 0) {
		lines.push("Certifications");
		for (const item of doc.certifications) {
			const title = [item.name, item.issuer].filter(Boolean).join(", ");
			lines.push(item.date ? `${title} (${item.date})` : title);
		}
		lines.push("");
	}

	if (doc.skills.length > 0) {
		lines.push("Skills");
		lines.push(doc.skills.join(", "));
	}

	return lines.join("\n");
}
