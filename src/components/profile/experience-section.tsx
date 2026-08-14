import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { RolePanel } from "#/components/profile/role-panel";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { currentYearMonth } from "#/components/ui/month-field";
import { addRoleFn } from "#/server/functions";
import type { Bank } from "#/shared/compile";

import { factCount, focusFirstField, useRefresh } from "./helpers";

export function ExperienceSection({ bank }: { bank: Bank | null }) {
	const addRole = useServerFn(addRoleFn);
	const refresh = useRefresh();
	const roles = bank?.roles ?? [];
	const facts = factCount(bank);

	async function createRole() {
		const created = await addRole({
			data: {
				employer: "",
				title: "",
				startDate: currentYearMonth(),
				register: "startup",
			},
		});
		await refresh();
		focusFirstField(`role-${created.id}`);
	}

	if (!bank) {
		return (
			<section>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Experience
				</h1>
				<Empty className="mt-6 border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>Add your contact details first</EmptyTitle>
						<EmptyDescription>
							A role needs a profile to live on.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button asChild>
							<Link to="/profile" search={{ section: "contact" }}>
								Go to contact
							</Link>
						</Button>
					</EmptyContent>
				</Empty>
			</section>
		);
	}

	return (
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Experience
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{roles.length} {roles.length === 1 ? "role" : "roles"} · {facts}{" "}
					{facts === 1 ? "fact" : "facts"}
				</p>
			</div>
			{roles.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No roles yet</EmptyTitle>
						<EmptyDescription>
							Add a role to start collecting facts. Confirmed facts become the
							page.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button type="button" onClick={() => void createRole()}>
							Add role
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="grid gap-4">
					{roles.map((role) => (
						<RolePanel key={role.id} role={role} />
					))}
					<Button
						type="button"
						variant="secondary"
						className="w-fit"
						onClick={() => void createRole()}
					>
						Add role
					</Button>
				</div>
			)}
		</section>
	);
}
