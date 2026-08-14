import type { ResumeDocument } from "./schema/document";

export function formatYearMonthRange(
	start: string,
	end: string | null | undefined,
): string {
	return `${start} - ${end ?? "Present"}`;
}

/** A role a writer has only half-filled still reads as a line, not a comma. */
export function roleHeading(role: { title: string; employer: string }): string {
	return [role.title.trim(), role.employer.trim()].filter(Boolean).join(", ");
}

export function contactLine(doc: ResumeDocument): string {
	const bits = [
		doc.contact.email,
		doc.contact.phone,
		[doc.contact.city, doc.contact.region, doc.contact.country]
			.filter(Boolean)
			.join(", "),
		...doc.contact.links.map((link) => link.url),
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
