import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Field } from "#/components/field";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { useAutosave } from "#/hooks/use-autosave";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";
import { cn } from "#/lib/utils";
import {
	deleteEvidenceFn,
	restoreEvidenceFn,
	updateEvidenceFn,
} from "#/server/functions";
import type { Evidence } from "#/shared";
import { compileEvidenceBullet } from "#/shared/compile";

import { factGapLine, useRefresh } from "./helpers";

type FactDraft = {
	action: string;
	object: string;
	method: string;
	constraint: string;
	metric: string;
	baseline: string;
	unit: string;
	direction: "" | "up" | "down";
	skills: string;
	voiceNote: string;
	confirmed: boolean;
};

function fromItem(item: Evidence): FactDraft {
	return {
		action: item.action,
		object: item.object,
		method: item.method.join(", "),
		constraint: item.constraint ?? "",
		metric: item.result?.metric?.toString() ?? "",
		baseline: item.result?.baseline?.toString() ?? "",
		unit: item.result?.unit ?? "",
		direction: item.result?.direction ?? "",
		skills: item.skills.join(", "),
		voiceNote: item.voiceNote ?? "",
		confirmed: item.confirmed,
	};
}

export function FactRow({ item }: { item: Evidence }) {
	const update = useServerFn(updateEvidenceFn);
	const remove = useServerFn(deleteEvidenceFn);
	const restore = useServerFn(restoreEvidenceFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState(() => fromItem(item));
	const preview = compileEvidenceBullet({
		...item,
		action: draft.action,
		object: draft.object,
		method: draft.method
			.split(",")
			.map((part) => part.trim())
			.filter(Boolean),
		constraint: draft.constraint || undefined,
		skills: draft.skills
			.split(",")
			.map((part) => part.trim())
			.filter(Boolean),
		voiceNote: draft.voiceNote || undefined,
		confirmed: draft.confirmed,
		result: draft.metric
			? {
					metric: draft.metric,
					baseline: draft.baseline || undefined,
					unit: draft.unit || undefined,
					direction: draft.direction || undefined,
					source: "user" as const,
				}
			: undefined,
	});
	const gap = factGapLine({
		...item,
		action: draft.action,
		object: draft.object,
		confirmed: draft.confirmed,
	});

	const { flush } = useAutosave({
		value: draft,
		commit: async (next) => {
			await update({
				data: {
					id: item.id,
					action: next.action,
					object: next.object,
					method: next.method,
					constraint: next.constraint,
					metric: next.metric,
					baseline: next.baseline,
					unit: next.unit,
					direction: next.direction || undefined,
					skills: next.skills,
					voiceNote: next.voiceNote,
					confirmed: next.confirmed,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<FactDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`fact-${item.id}`}
			className={cn(
				"status-fade rounded-[10px] border p-3",
				draft.confirmed
					? "border-[var(--hairline)]"
					: "border-[var(--warn)] bg-[var(--warn-wash)]",
			)}
		>
			<div className="flex items-start gap-3">
				<span
					className={cn(
						"status-fade mt-1 text-[13px]",
						draft.confirmed ? "text-[var(--ok)]" : "text-[var(--warn)]",
					)}
					aria-hidden
				>
					{draft.confirmed ? "✓" : "○"}
				</span>
				<span className="sr-only">
					{draft.confirmed ? "Confirmed" : "Unconfirmed"}
				</span>
				<p className="m-0 min-w-0 flex-1 text-[14px] leading-[1.6]">
					{draft.action.trim() || draft.object.trim() ? preview : "New fact"}
				</p>
				<span className="shrink-0 font-mono text-[12px] text-[var(--ink-3)]">
					{item.id.slice(0, 8)}
				</span>
			</div>
			{gap ? (
				<p className="mt-2 mb-0 pl-6 text-[12px] text-[var(--warn)]">{gap}</p>
			) : null}

			<div className="field-grid mt-3">
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Action">
						<Input
							value={draft.action}
							onChange={(event) => patch({ action: event.target.value })}
							onBlur={() => void flush()}
							placeholder="Built"
						/>
					</Field>
					<Field label="Object">
						<Input
							value={draft.object}
							onChange={(event) => patch({ object: event.target.value })}
							onBlur={() => void flush()}
							placeholder="the billing pipeline"
						/>
					</Field>
				</div>
				<details className="group">
					<summary className="cursor-pointer text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)]">
						More
					</summary>
					<div className="field-grid mt-3">
						<Field label="Tools / methods">
							<Input
								value={draft.method}
								onChange={(event) => patch({ method: event.target.value })}
								onBlur={() => void flush()}
								placeholder="Airflow, dbt"
							/>
						</Field>
						<Field label="Constraint">
							<Input
								value={draft.constraint}
								onChange={(event) => patch({ constraint: event.target.value })}
								onBlur={() => void flush()}
							/>
						</Field>
						<div className="grid gap-3 sm:grid-cols-4">
							<Field label="Metric">
								<Input
									value={draft.metric}
									onChange={(event) => patch({ metric: event.target.value })}
									onBlur={() => void flush()}
								/>
							</Field>
							<Field label="Baseline">
								<Input
									value={draft.baseline}
									onChange={(event) => patch({ baseline: event.target.value })}
									onBlur={() => void flush()}
								/>
							</Field>
							<Field label="Unit">
								<Input
									value={draft.unit}
									onChange={(event) => patch({ unit: event.target.value })}
									onBlur={() => void flush()}
									placeholder="%, hours"
								/>
							</Field>
							<Field label="Direction">
								<Select
									value={draft.direction || "__none"}
									onValueChange={(value) =>
										patch({
											direction:
												value === "__none" ? "" : (value as "up" | "down"),
										})
									}
								>
									<SelectTrigger className="w-full" onBlur={() => void flush()}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="__none">—</SelectItem>
										<SelectItem value="up">Up</SelectItem>
										<SelectItem value="down">Down</SelectItem>
									</SelectContent>
								</Select>
							</Field>
						</div>
						<Field label="Skills shown here">
							<Input
								value={draft.skills}
								onChange={(event) => patch({ skills: event.target.value })}
								onBlur={() => void flush()}
							/>
						</Field>
						<Field label="Talking point">
							<Textarea
								value={draft.voiceNote}
								onChange={(event) => patch({ voiceNote: event.target.value })}
								onBlur={() => void flush()}
							/>
						</Field>
					</div>
				</details>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex items-center gap-2 text-[13px]">
						<Checkbox
							checked={draft.confirmed}
							onCheckedChange={(checked) => {
								patch({ confirmed: checked === true });
							}}
							aria-label="Confirmed — I can defend this line"
						/>
						<span>Confirmed — I can defend this line</span>
					</div>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						onClick={() => {
							void undoableDelete({
								title: "Fact deleted",
								onDelete: async () => {
									await remove({ data: { id: item.id } });
									await refresh();
								},
								restore: async () => {
									await restore({ data: { id: item.id } });
									await refresh();
								},
							});
						}}
					>
						Delete
					</Button>
				</div>
			</div>
		</article>
	);
}
