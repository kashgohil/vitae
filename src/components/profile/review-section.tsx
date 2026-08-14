import { FactRow } from "#/components/profile/fact-row";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import type { Bank } from "#/shared/compile";

export function ReviewSection({ bank }: { bank: Bank | null }) {
	const groups =
		bank?.roles
			.map((role) => ({
				role,
				facts: role.evidence.filter((item) => !item.confirmed),
			}))
			.filter((group) => group.facts.length > 0) ?? [];
	const total = groups.reduce((sum, group) => sum + group.facts.length, 0);

	return (
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Needs review
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{total} {total === 1 ? "fact" : "facts"} waiting to be confirmed
				</p>
			</div>
			{groups.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>Nothing needs review</EmptyTitle>
						<EmptyDescription>
							Unconfirmed facts show up here until you can defend them.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<div className="grid gap-6">
					{groups.map((group) => (
						<div key={group.role.id} className="grid gap-3">
							<h2 className="text-[16px] leading-[1.4] font-semibold tracking-[-0.014em]">
								{group.role.title || "Untitled role"}
								{group.role.employer ? ` · ${group.role.employer}` : ""}
							</h2>
							{group.facts.map((item) => (
								<FactRow key={item.id} item={item} />
							))}
						</div>
					))}
				</div>
			)}
		</section>
	);
}
