import { Link } from "@tanstack/react-router";

import { Mark } from "#/components/ui/mark";
import { SaveStatus } from "#/components/ui/save-status";
import { useSaveStatus } from "#/hooks/use-autosave";
import type { Bank } from "#/shared/compile";

import { contactComplete, type ProfileSection, reviewCount } from "./helpers";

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
				section="projects"
				active={!review && section === "projects"}
				label="Projects"
				meta={String(bank?.projects.length ?? 0)}
			/>
			<RailLink
				section="publications"
				active={!review && section === "publications"}
				label="Publications"
				meta={String(bank?.publications.length ?? 0)}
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
			<div className="rail-sep" />
			<Link
				to="/profile"
				search={{ review: 1 }}
				className="rail-item"
				aria-current={review ? "page" : undefined}
			>
				Needs review
				{pending > 0 ? (
					<Mark density="review" label="awaiting review">
						{pending}
					</Mark>
				) : (
					<span className="tabular-nums text-[12px] text-[var(--ink-2)]">
						0
					</span>
				)}
			</Link>
			<Link to="/import" className="rail-item">
				Import a resume
			</Link>
			<div className="profile-rail-foot mt-auto px-3 pt-4">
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
			className="rail-item"
			aria-current={active ? "page" : undefined}
		>
			{label}
			{meta ? (
				<span className="tabular-nums text-[12px] text-[var(--ink-2)]">
					{meta}
					{metaLabel ? <span className="sr-only"> {metaLabel}</span> : null}
				</span>
			) : null}
		</Link>
	);
}
