import { Link } from "@tanstack/react-router";

import { SaveStatus } from "#/components/ui/save-status";
import { useSaveStatus } from "#/hooks/use-autosave";
import { cn } from "#/lib/utils";
import type { ReadyChecklist, StrategyBrief } from "#/shared";

import {
	type ApplicationSection,
	draftLineCount,
	failingCheckCount,
	requirementCount,
} from "./helpers";

type DraftLike = {
	document: { experience: Array<{ bullets: unknown[] }> };
	checklist: ReadyChecklist;
} | null;

export function SectionRail({
	applicationId,
	title,
	company,
	section,
	jobProfile,
	brief,
	approved,
	draft,
}: {
	applicationId: string;
	title?: string;
	company?: string;
	section: ApplicationSection;
	jobProfile: {
		requiredSkills: string[];
		preferredSkills: string[];
		hardFilters: { certifications: string[] };
	} | null;
	brief: StrategyBrief | null;
	approved: boolean;
	draft: DraftLike;
}) {
	const { state, retry } = useSaveStatus();
	const gaps = brief?.gaps ?? [];
	const heading = [title, company].filter(Boolean).join(" · ") || "Untitled";

	return (
		<nav className="application-rail" aria-label="Application sections">
			<p className="rail-note mb-2 font-semibold text-[var(--ink)]">
				{heading}
			</p>
			<RailLink
				applicationId={applicationId}
				section="requirements"
				active={section === "requirements"}
				label="Requirements"
				meta={String(requirementCount(jobProfile))}
			/>
			<RailLink
				applicationId={applicationId}
				section="brief"
				active={section === "brief"}
				label="Brief"
				meta={approved ? "✓" : undefined}
				metaLabel={approved ? "Approved" : undefined}
			/>
			<RailLink
				applicationId={applicationId}
				section="draft"
				active={section === "draft"}
				label="Draft"
				meta={String(draftLineCount(draft))}
			/>
			<RailLink
				applicationId={applicationId}
				section="checks"
				active={section === "checks"}
				label="Checks"
				meta={String(failingCheckCount(draft?.checklist))}
				warn={failingCheckCount(draft?.checklist) > 0}
			/>
			<div className="rail-sep" />
			<p className="rail-note pb-1 font-semibold">Gaps</p>
			{gaps.length === 0 ? (
				<p className="rail-note">None</p>
			) : (
				gaps.map((gap) => (
					<div
						key={gap.skill}
						className="flex h-[30px] items-center justify-between gap-2 px-3 text-[13px] tracking-[-0.006em] text-[var(--ink-2)]"
					>
						<span className="min-w-0 truncate">{gap.skill}</span>
						<span
							className={cn(
								"shrink-0 text-[12px]",
								gap.required
									? "font-semibold text-[var(--ink)]"
									: "text-[var(--ink-2)]",
							)}
						>
							{gap.required ? "req" : "pref"}
						</span>
					</div>
				))
			)}
			<div className="application-rail-foot mt-auto px-3 pt-4">
				<SaveStatus state={state} onRetry={retry} />
			</div>
		</nav>
	);
}

function RailLink({
	applicationId,
	section,
	active,
	label,
	meta,
	metaLabel,
	warn,
}: {
	applicationId: string;
	section: ApplicationSection;
	active: boolean;
	label: string;
	meta?: string;
	metaLabel?: string;
	warn?: boolean;
}) {
	return (
		<Link
			to="/applications/$applicationId"
			params={{ applicationId }}
			search={{ section }}
			className="rail-item"
			aria-current={active ? "page" : undefined}
		>
			{label}
			{meta ? (
				<span
					className={cn(
						"tabular-nums text-[12px]",
						warn ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-2)]",
					)}
				>
					{meta}
					{metaLabel ? <span className="sr-only"> {metaLabel}</span> : null}
				</span>
			) : null}
		</Link>
	);
}
