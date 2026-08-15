import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Field } from "#/components/field";
import { FactRow } from "#/components/profile/fact-row";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { currentYearMonth, MonthField } from "#/components/ui/month-field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useAutosave } from "#/hooks/use-autosave";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";
import {
	addEvidenceFn,
	deleteRoleFn,
	restoreRoleFn,
	updateRoleFn,
} from "#/server/functions";
import type { CompanyRegister } from "#/shared";
import type { BankRole } from "#/shared/compile";

import { focusFirstField, useRefresh } from "./helpers";

type RoleDraft = {
	title: string;
	employer: string;
	location: string;
	descriptor: string;
	startDate: string;
	endDate: string | null;
	register: CompanyRegister;
};

function fromRole(role: BankRole): RoleDraft {
	return {
		title: role.title,
		employer: role.employer,
		location: role.location ?? "",
		descriptor: role.descriptor ?? "",
		startDate: role.startDate || currentYearMonth(),
		endDate: role.endDate,
		register: role.register,
	};
}

export function RolePanel({ role }: { role: BankRole }) {
	const update = useServerFn(updateRoleFn);
	const remove = useServerFn(deleteRoleFn);
	const restore = useServerFn(restoreRoleFn);
	const addEvidence = useServerFn(addEvidenceFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState(() => fromRole(role));

	const { flush } = useAutosave({
		value: draft,
		commit: async (next) => {
			await update({
				data: {
					id: role.id,
					title: next.title,
					employer: next.employer,
					location: next.location,
					descriptor: next.descriptor,
					startDate: next.startDate,
					endDate: next.endDate ?? undefined,
					register: next.register,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<RoleDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`role-${role.id}`}
			className="border border-[var(--hairline)] bg-[var(--surface)] p-4 shadow-none"
		>
			<div className="field-grid">
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Title">
						<Input
							value={draft.title}
							onChange={(event) => patch({ title: event.target.value })}
							onBlur={() => void flush()}
						/>
					</Field>
					<Field label="Employer">
						<Input
							value={draft.employer}
							onChange={(event) => patch({ employer: event.target.value })}
							onBlur={() => void flush()}
						/>
					</Field>
				</div>
				<div className="grid gap-3 sm:grid-cols-3">
					<MonthField
						label="Start"
						value={draft.startDate}
						onChange={(value) => {
							if (typeof value === "string") patch({ startDate: value });
						}}
						onBlur={() => void flush()}
					/>
					<MonthField
						label="End"
						value={draft.endDate}
						allowPresent
						onChange={(value) => {
							patch({ endDate: value === undefined ? null : value });
						}}
						onBlur={() => void flush()}
					/>
					<Field label="Location">
						<Input
							value={draft.location}
							onChange={(event) => patch({ location: event.target.value })}
							onBlur={() => void flush()}
						/>
					</Field>
				</div>
				<div className="grid gap-3">
					<Field label="What the employer does">
						<Input
							value={draft.descriptor}
							placeholder="Threat Intelligence Platform"
							onChange={(event) => patch({ descriptor: event.target.value })}
							onBlur={() => void flush()}
						/>
					</Field>
				</div>
				<details>
					<summary className="cursor-pointer text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)]">
						More
					</summary>
					<div className="mt-3 max-w-xs">
						<Field label="Company size">
							<Select
								value={draft.register}
								onValueChange={(value) =>
									patch({ register: value as CompanyRegister })
								}
							>
								<SelectTrigger className="w-full" onBlur={() => void flush()}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="startup">Startup</SelectItem>
									<SelectItem value="mid">Mid-market</SelectItem>
									<SelectItem value="enterprise">Enterprise</SelectItem>
								</SelectContent>
							</Select>
						</Field>
					</div>
				</details>
			</div>

			<div className="mt-4 grid gap-3">
				{role.evidence.map((item) => (
					<FactRow key={item.id} item={item} />
				))}
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Button
						type="button"
						size="sm"
						variant="secondary"
						onClick={async () => {
							const created = await addEvidence({
								data: {
									roleId: role.id,
									action: "",
									object: "",
									method: "",
									constraint: "",
									metric: "",
									baseline: "",
									unit: "",
									skills: "",
									voiceNote: "",
									confirmed: false,
								},
							});
							await refresh();
							focusFirstField(`fact-${created.id}`);
						}}
					>
						Add a fact
					</Button>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						onClick={() => {
							void undoableDelete({
								title: "Role deleted",
								onDelete: async () => {
									await remove({ data: { id: role.id } });
									await refresh();
								},
								restore: async () => {
									await restore({ data: { id: role.id } });
									await refresh();
								},
							});
						}}
					>
						Delete role
					</Button>
				</div>
			</div>
		</article>
	);
}
