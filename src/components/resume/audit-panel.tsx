import type { Audit, ReadyChecklist } from "#/shared";

export function AuditPanel({
	audit,
	checklist,
}: {
	audit: Audit;
	checklist: ReadyChecklist;
}) {
	return (
		<div className="grid gap-3 text-sm">
			<div className="rounded-lg border border-[var(--hairline)] p-3">
				<p className="field-label mb-2">Ready checklist</p>
				<ul className="m-0 grid gap-1 p-0">
					<Check
						ok={checklist.parseOk}
						label="Parser extracted name, dates, titles, skills"
					/>
					<Check
						ok={checklist.slopClear}
						label="No blocking language flags (verbs, JD mirror)"
					/>
					<Check
						ok={checklist.requiredGaps.length === 0 || checklist.gapsReviewed}
						label={
							checklist.requiredGaps.length === 0
								? "No required skill gaps"
								: `Required gaps reviewed (${checklist.requiredGaps.join(", ")})`
						}
					/>
					<Check
						ok={checklist.talkingPointsComplete}
						label="Talking points on every line"
					/>
					<Check ok={checklist.canExport} label="Clear to approve for export" />
				</ul>
			</div>
			<div className="rounded-lg border border-[var(--hairline)] p-3">
				<p className="field-label mb-2">Parse</p>
				<p className="m-0">
					{audit.parse.ok ? "Clean extract" : audit.parse.issues.join(" ")}
				</p>
				<p className="mt-2 mb-0 text-[var(--ink-2)]">
					{audit.parse.extracted.name} · {audit.parse.extracted.email}
				</p>
			</div>
			<div className="rounded-lg border border-[var(--hairline)] p-3">
				<p className="field-label mb-2">Job fit</p>
				<ul className="mt-0 mb-0 pl-5">
					{audit.fit.requiredSkills.map((item) => (
						<li key={item.skill}>
							{item.skill}: {item.status}
						</li>
					))}
					<li>Title family: {audit.fit.titleFamily ? "yes" : "no"}</li>
					<li>Seniority: {audit.fit.seniorityAligned ? "aligned" : "off"}</li>
				</ul>
			</div>
			{audit.slop.fingerprints.length > 0 ? (
				<div className="rounded-lg border border-[var(--hairline)] p-3">
					<p className="field-label mb-2">Language flags</p>
					<ul className="mt-0 mb-0 pl-5">
						{audit.slop.fingerprints.map((item) => (
							<li key={`${item.kind}-${item.detail}`}>
								{item.kind}: {item.detail}
							</li>
						))}
					</ul>
				</div>
			) : null}
		</div>
	);
}

function Check({ ok, label }: { ok: boolean; label: string }) {
	return (
		<li className="flex gap-2 list-none">
			<span>{ok ? "✓" : "○"}</span>
			<span>{label}</span>
		</li>
	);
}
