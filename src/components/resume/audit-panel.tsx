import { StatusRow } from "#/components/application/status-chip";
import { Swatch } from "#/components/ui/mark";
import type { Audit, ReadyChecklist } from "#/shared";

export function AuditPanel({
	audit,
	checklist,
}: {
	audit: Audit;
	checklist: ReadyChecklist;
}) {
	const gapsOk = checklist.requiredGaps.length === 0 || checklist.gapsReviewed;

	return (
		<div className="grid gap-4 text-[14px]">
			<div className="border border-[var(--hairline)] p-4">
				<p className="mb-3 text-[16px] leading-[1.4] font-semibold tracking-[-0.014em]">
					Before you export
				</p>
				<ul className="m-0 grid gap-2 p-0">
					<StatusRow
						ok={checklist.parseOk}
						label="ATS extracted your name, dates, titles and skills"
					/>
					<StatusRow
						ok={checklist.slopClear}
						label="No blocking language flags"
					/>
					<StatusRow
						ok={gapsOk}
						label={
							checklist.requiredGaps.length === 0
								? "No required skill gaps"
								: "Required gaps reviewed"
						}
						detail={
							checklist.requiredGaps.length > 0
								? checklist.requiredGaps.join(", ")
								: undefined
						}
					/>
					<StatusRow
						ok={checklist.talkingPointsComplete}
						label="Talking points on every line"
						detail={
							checklist.talkingPointsComplete
								? undefined
								: `${audit.slop.missingTalkingPoints.length} missing`
						}
					/>
					<StatusRow
						ok={checklist.canExport}
						label="Clear to approve for export"
					/>
				</ul>
			</div>
			<div className="border border-[var(--hairline)] p-4">
				<p className="mb-2 text-[12px] text-[var(--ink-2)]">ATS check</p>
				<p className="m-0">
					{audit.parse.ok ? "Clean extract" : audit.parse.issues.join(" ")}
				</p>
				<p className="mt-2 mb-0 text-[var(--ink-2)]">
					{[audit.parse.extracted.name, audit.parse.extracted.email]
						.filter(Boolean)
						.join(" · ")}
				</p>
			</div>
			<div className="border border-[var(--hairline)] p-4">
				<p className="mb-2 text-[12px] text-[var(--ink-2)]">Requirements</p>
				<ul className="m-0 grid gap-1 p-0">
					{audit.fit.requiredSkills.map((item) => (
						<StatusRow
							key={item.skill}
							ok={item.status !== "missing"}
							label={item.skill}
							detail={
								item.status === "present-with-recency"
									? "evidenced"
									: item.status === "present"
										? "partially evidenced"
										: "gap"
							}
						/>
					))}
					<StatusRow ok={audit.fit.titleFamily} label="Title family" />
					<StatusRow
						ok={audit.fit.seniorityAligned}
						label="Seniority aligned"
					/>
				</ul>
			</div>
			{audit.slop.fingerprints.length > 0 ? (
				<div className="border border-[var(--hairline)] p-4">
					<p className="mb-2 text-[12px] text-[var(--ink-2)]">Language flags</p>
					<ul className="m-0 grid gap-1 p-0">
						{audit.slop.fingerprints.map((item) => (
							<li
								key={`${item.kind}-${item.detail}`}
								className="list-none text-[14px]"
							>
								<Swatch
									density="review"
									className="mr-1 inline-block align-[-1px]"
								/>
								<span className="sr-only">Flagged</span>
								{item.kind}: {item.detail}
							</li>
						))}
					</ul>
				</div>
			) : null}
		</div>
	);
}
