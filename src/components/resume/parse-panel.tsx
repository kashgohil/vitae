import type { ParseHealth } from "#/shared";

export function ParsePanel({ report }: { report: ParseHealth | null }) {
	if (!report) {
		return (
			<div className="island-shell mt-4 rounded-xl p-4 text-sm text-[var(--sea-ink-soft)]">
				Export or run a parse check to see the structured record a parser would
				store.
			</div>
		);
	}

	return (
		<div className="island-shell mt-4 rounded-xl p-4">
			<p className="island-kicker">Parse health</p>
			<p className="mt-2 mb-3 text-sm">
				{report.ok
					? "Fields extracted cleanly."
					: "The parser would miss something."}
			</p>
			{report.issues.length > 0 ? (
				<ul className="mt-0 mb-3 list-disc pl-5 text-sm text-[#8a3d32]">
					{report.issues.map((issue) => (
						<li key={issue}>{issue}</li>
					))}
				</ul>
			) : null}
			<dl className="grid gap-2 text-sm">
				<Row label="Name" value={report.extracted.name} />
				<Row label="Email" value={report.extracted.email} />
				<Row label="Titles" value={report.extracted.titles.join(", ")} />
				<Row label="Employers" value={report.extracted.employers.join(", ")} />
				<Row label="Dates" value={report.extracted.dates.join(", ")} />
				<Row label="Skills" value={report.extracted.skills.join(", ")} />
			</dl>
		</div>
	);
}

function Row({ label, value }: { label: string; value: string | null }) {
	return (
		<div>
			<dt className="field-label mb-0">{label}</dt>
			<dd className="m-0 text-[var(--sea-ink)]">{value || "—"}</dd>
		</div>
	);
}
