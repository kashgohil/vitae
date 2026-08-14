import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { ResumePaper } from "#/components/resume/paper";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { exportDraftFn } from "#/server/functions";
import type { ReadyChecklist, ResumeDocument } from "#/shared";

import { downloadBase64, failingCheckCount } from "./helpers";

export function PreviewPane({
	document,
	versionId,
	ready,
	checklist,
}: {
	document: ResumeDocument | null;
	versionId?: string;
	ready: boolean;
	checklist?: ReadyChecklist;
}) {
	const exportDraft = useServerFn(exportDraftFn);
	const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const left = checklist ? failingCheckCount(checklist) : 0;

	async function runExport(format: "pdf" | "docx") {
		if (!versionId) return;
		try {
			setBusy(format);
			setError(null);
			const file = await exportDraft({
				data: { versionId, format },
			});
			downloadBase64(file.filename, file.mime, file.base64);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Export failed.");
		} finally {
			setBusy(null);
		}
	}

	return (
		<div className="grid gap-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-3)]">Preview</p>
				{checklist ? (
					<StatusChip tone={left === 0 ? "ok" : "warn"}>
						{left === 0
							? "Clear to export"
							: `${left} ${left === 1 ? "check" : "checks"} left`}
					</StatusChip>
				) : null}
			</div>
			<ResumePaper
				document={document}
				template={document?.template ?? "serif"}
			/>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-3)]">
					Standard · Source Serif · 10.5pt
				</p>
				<div className="flex flex-wrap gap-2">
					<Button
						size="sm"
						disabled={!versionId || !ready || Boolean(busy)}
						onClick={() => void runExport("pdf")}
					>
						{busy === "pdf" ? "Exporting…" : "Export PDF"}
					</Button>
					<Button
						size="sm"
						variant="secondary"
						disabled={!versionId || !ready || Boolean(busy)}
						onClick={() => void runExport("docx")}
					>
						{busy === "docx" ? "Exporting…" : "Export DOCX"}
					</Button>
				</div>
			</div>
			{error ? (
				<Alert variant="destructive">
					<AlertTitle>Export failed</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
		</div>
	);
}
