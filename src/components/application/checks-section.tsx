import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AuditPanel } from "#/components/resume/audit-panel";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { acknowledgeGapsFn, markDraftReadyFn } from "#/server/functions";
import type { Audit, ReadyChecklist } from "#/shared";

import { exportBlockers, useRefresh } from "./helpers";

export function ChecksSection({
	draft,
}: {
	draft: {
		id: string;
		ready: boolean;
		audit: Audit;
		checklist: ReadyChecklist;
	} | null;
}) {
	const markReady = useServerFn(markDraftReadyFn);
	const acknowledgeGaps = useServerFn(acknowledgeGapsFn);
	const refresh = useRefresh();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (!draft) {
		return (
			<section>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Checks
				</h1>
				<Empty className="mt-6 border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>Compile a draft first</EmptyTitle>
						<EmptyDescription>
							ATS check, language flags, and export gates appear after a draft
							exists.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			</section>
		);
	}

	const blockers = exportBlockers(draft.checklist);
	const canApprove = draft.ready || draft.checklist.canExport;

	return (
		<section className="grid gap-6">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Checks
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					Approve for export when every blocking check is clear.
				</p>
			</div>

			<AuditPanel audit={draft.audit} checklist={draft.checklist} />

			{draft.checklist.requiredGaps.length > 0 &&
			!draft.checklist.gapsReviewed ? (
				<Button
					type="button"
					variant="secondary"
					onClick={async () => {
						await acknowledgeGaps({ data: { versionId: draft.id } });
						await refresh();
					}}
				>
					I will not fake these required gaps
				</Button>
			) : null}

			{error ? (
				<Alert variant="destructive">
					<AlertTitle>Could not update approval</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			{!canApprove && blockers.length > 0 ? (
				<p className="m-0 text-[13px] text-[var(--ink-2)]">
					Blocked by {blockers.join("; ")}.
				</p>
			) : null}

			<Button
				type="button"
				disabled={busy || !canApprove}
				onClick={async () => {
					try {
						setBusy(true);
						setError(null);
						await markReady({
							data: { versionId: draft.id, ready: !draft.ready },
						});
						await refresh();
					} catch (cause) {
						setError(cause instanceof Error ? cause.message : "Not ready.");
					} finally {
						setBusy(false);
					}
				}}
			>
				{draft.ready ? "Remove approval" : "Approve for export"}
			</Button>
		</section>
	);
}
