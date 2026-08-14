import { Link } from "@tanstack/react-router";

import { SaveStatus } from "#/components/ui/save-status";
import { Separator } from "#/components/ui/separator";
import { useSaveStatus } from "#/hooks/use-autosave";
import { cn } from "#/lib/utils";
import type { ReadyChecklist, StrategyBrief } from "#/shared";

import {
	type ApplicationSection,
	draftLineCount,
	failingCheckCount,
	requirementCount,
} from "./helpers";

const itemClass =
	"flex h-8 w-full items-center justify-between gap-2 px-2.5 text-left text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)] no-underline";
const itemActiveClass = "bg-[var(--surface-2)] text-[var(--ink)]";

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
			<p className="mb-2 px-2.5 text-[12px] leading-[1.5] text-[var(--ink-2)]">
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
			<Separator className="my-2" />
			<p className="px-2.5 py-1 text-[12px] text-[var(--ink-3)]">Gaps</p>
			{gaps.length === 0 ? (
				<p className="px-2.5 text-[12px] text-[var(--ink-3)]">None</p>
			) : (
				gaps.map((gap) => (
					<div
						key={gap.skill}
						className="flex h-8 items-center justify-between gap-2 px-2.5 text-[13px] tracking-[-0.006em] text-[var(--ink-2)]"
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
			<div className="application-rail-foot mt-auto pt-4">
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
			className={cn(itemClass, active && itemActiveClass)}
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
