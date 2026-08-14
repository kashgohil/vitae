import { cn } from "#/lib/utils";
import type { ResumeDocument } from "#/shared";
import { contactLine, formatYearMonthRange } from "#/shared/plain-text";

export function ResumePaper({
	document,
	template,
}: {
	document: ResumeDocument | null;
	template: ResumeDocument["template"];
}) {
	if (!document) {
		return (
			<div className="paper text-sm text-[#5b6a68]">
				Save contact details to see the page.
			</div>
		);
	}

	return (
		<article
			className={cn(
				"paper",
				template === "serif" ? "paper-serif" : "paper-sans",
			)}
		>
			<p className="island-kicker mb-2">Preview</p>
			<h1 className="m-0 text-[1.55rem] leading-none">
				{document.contact.fullName}
			</h1>
			<p className="mt-2 mb-1 text-[0.95rem] text-[#3d4a48]">
				{document.headline}
			</p>
			<p className="mt-0 mb-3 text-[0.78rem] text-[#5b6a68]">
				{contactLine(document)}
			</p>
			{document.summary ? (
				<p className="mt-0 mb-3 text-[0.92rem]">{document.summary}</p>
			) : null}

			{document.experience.length > 0 ? (
				<section>
					<h2>Experience</h2>
					{document.experience.map((role) => (
						<div key={role.roleId} className="mb-3">
							<p className="m-0 font-semibold">
								{role.title}, {role.employer}
							</p>
							<p className="mt-0.5 mb-1 text-[0.78rem] text-[#5b6a68]">
								{formatYearMonthRange(role.startDate, role.endDate)}
								{role.location ? ` | ${role.location}` : ""}
							</p>
							{role.bullets.length > 0 ? (
								<ul>
									{role.bullets.map((bullet) => (
										<li key={bullet.id}>{bullet.text}</li>
									))}
								</ul>
							) : null}
							{role.skillsUsed.length > 0 ? (
								<p className="mt-1 mb-0 text-[0.78rem] text-[#5b6a68]">
									Skills used: {role.skillsUsed.join(", ")}
								</p>
							) : null}
						</div>
					))}
				</section>
			) : null}

			{document.education.length > 0 ? (
				<section>
					<h2>Education</h2>
					{document.education.map((item) => (
						<p key={item.id} className="my-1">
							{[item.degree, item.field, item.institution]
								.filter(Boolean)
								.join(", ")}
							{item.startDate || item.endDate
								? ` · ${formatYearMonthRange(item.startDate ?? "", item.endDate ?? null)}`
								: ""}
						</p>
					))}
				</section>
			) : null}

			{document.certifications.length > 0 ? (
				<section>
					<h2>Certifications</h2>
					{document.certifications.map((item) => (
						<p key={item.id} className="my-1">
							{[item.name, item.issuer, item.date].filter(Boolean).join(", ")}
						</p>
					))}
				</section>
			) : null}

			{document.skills.length > 0 ? (
				<section>
					<h2>Skills</h2>
					<p className="my-1">{document.skills.join(", ")}</p>
				</section>
			) : null}
		</article>
	);
}
