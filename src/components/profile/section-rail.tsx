import { Link } from "@tanstack/react-router";

import { SaveStatus } from "#/components/ui/save-status";
import { Separator } from "#/components/ui/separator";
import { useSaveStatus } from "#/hooks/use-autosave";
import { cn } from "#/lib/utils";
import type { Bank } from "#/shared/compile";

import { contactComplete, type ProfileSection, reviewCount } from "./helpers";

const itemClass =
	"flex h-8 w-full items-center justify-between gap-2 px-2.5 text-left text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)] no-underline";
const itemActiveClass = "bg-[var(--surface-2)] text-[var(--ink)]";

export function SectionRail({
	bank,
	section,
	review,
}: {
	bank: Bank | null;
	section: ProfileSection;
	review: boolean;
}) {
	const { state, retry } = useSaveStatus();
	const contactDone = contactComplete(bank?.profile);
	const pending = reviewCount(bank);

	return (
		<nav className="profile-rail" aria-label="Profile sections">
			<RailLink
				section="contact"
				active={!review && section === "contact"}
				label="Contact"
				meta={contactDone ? "✓" : undefined}
				metaLabel={contactDone ? "Complete" : undefined}
			/>
			<RailLink
				section="experience"
				active={!review && section === "experience"}
				label="Experience"
				meta={String(bank?.roles.length ?? 0)}
			/>
			<RailLink
				section="education"
				active={!review && section === "education"}
				label="Education"
				meta={String(bank?.education.length ?? 0)}
			/>
			<RailLink
				section="certifications"
				active={!review && section === "certifications"}
				label="Certifications"
				meta={String(bank?.certifications.length ?? 0)}
			/>
			<RailLink
				section="skills"
				active={!review && section === "skills"}
				label="Skills"
				meta={String(bank?.skills.length ?? 0)}
			/>
			<Separator className="my-2" />
			<Link
				to="/profile"
				search={{ review: 1 }}
				className={cn(itemClass, review && itemActiveClass)}
			>
				Needs review
				<span
					className={cn(
						"tabular-nums text-[12px]",
						pending > 0
							? "font-semibold text-[var(--ink)]"
							: "text-[var(--ink-2)]",
					)}
				>
					{pending}
				</span>
			</Link>
			<Link to="/import" className={itemClass}>
				Import a resume
			</Link>
			<div className="profile-rail-foot mt-auto pt-4">
				<SaveStatus state={state} onRetry={retry} />
			</div>
		</nav>
	);
}

function RailLink({
	section,
	active,
	label,
	meta,
	metaLabel,
}: {
	section: ProfileSection;
	active: boolean;
	label: string;
	meta?: string;
	metaLabel?: string;
}) {
	return (
		<Link
			to="/profile"
			search={{ section }}
			className={cn(itemClass, active && itemActiveClass)}
		>
			{label}
			{meta ? (
				<span className="tabular-nums text-[12px] text-[var(--ink-3)]">
					{meta}
					{metaLabel ? <span className="sr-only"> {metaLabel}</span> : null}
				</span>
			) : null}
		</Link>
	);
}
