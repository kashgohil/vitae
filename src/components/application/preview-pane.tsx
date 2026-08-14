import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import {
	type PaperZoom,
	paginateDocument,
	ResumePaper,
} from "#/components/resume/paper";
import { FitReport, PaperToolbar } from "#/components/resume/preview-chrome";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { exportDraftFn, saveJobDesignFn } from "#/server/functions";
import type { ReadyChecklist, ResumeDesign, ResumeDocument } from "#/shared";
import { defaultDesign } from "#/shared/schema/design";

import { downloadBase64, failingCheckCount, useRefresh } from "./helpers";

export function PreviewPane({
	document,
	versionId,
	jobId,
	ready,
	checklist,
}: {
	document: ResumeDocument | null;
	versionId?: string;
	jobId: string;
	ready: boolean;
	checklist?: ReadyChecklist;
}) {
	const exportDraft = useServerFn(exportDraftFn);
	const saveDesign = useServerFn(saveJobDesignFn);
	const navigate = useNavigate();
	const refresh = useRefresh();
	const incoming = document?.design;
	const [design, setDesign] = useState<ResumeDesign>(
		() => incoming ?? defaultDesign(),
	);
	const [zoom, setZoom] = useState<PaperZoom>("fit");
	const [focused, setFocused] = useState<string | null>(null);
	const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const left = checklist ? failingCheckCount(checklist) : 0;
	const paged = document ? { ...document, design } : null;
	const result = paged ? paginateDocument(paged, design) : null;

	useEffect(() => {
		if (incoming) setDesign(incoming);
	}, [incoming]);

	async function commit(next: ResumeDesign) {
		setDesign(next);
		await saveDesign({ data: { jobId, design: next } });
		await refresh();
	}

	async function runExport(format: "pdf" | "docx") {
		if (!versionId) return;
		try {
			setBusy(format);
			setError(null);
			const file = await exportDraft({
				data: { versionId, format, design },
			});
			downloadBase64(file.filename, file.mime, file.base64);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Export failed.");
		} finally {
			setBusy(null);
		}
	}

	function jump(sourceId: string) {
		setFocused(sourceId);
		globalThis.document
			.getElementById(`paper-${sourceId}`)
			?.scrollIntoView({ block: "center" });
		void navigate({
			to: "/applications/$applicationId",
			params: { applicationId: jobId },
			search: { section: "draft" },
			hash: `line-${sourceId}`,
		});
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
			<PaperToolbar
				zoom={zoom}
				onZoom={setZoom}
				paperSize={design.paperSize}
				onPaperSize={(paperSize) => void commit({ ...design, paperSize })}
			/>
			<ResumePaper
				document={paged}
				design={design}
				zoom={zoom}
				culprits={result?.fit.culprits}
				focusedSourceId={focused}
			/>
			{paged && result ? (
				<FitReport
					document={paged}
					design={design}
					result={result}
					onTighten={(leading) =>
						void commit({
							...design,
							typography: { ...design.typography, leading },
						})
					}
					onJump={jump}
				/>
			) : null}
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-3)]">
					Standard · {design.typography.face === "times" ? "Times" : "Arial"} ·{" "}
					{design.typography.sizePt}pt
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
