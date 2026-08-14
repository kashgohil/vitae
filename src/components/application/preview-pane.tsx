import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { AtsChip, DesignPopover } from "#/components/resume/design-popover";
import { DocxExportNote } from "#/components/resume/docx-export-note";
import {
	type PaperZoom,
	paginateDocument,
	ResumePaper,
} from "#/components/resume/paper";
import { FitReport, PaperToolbar } from "#/components/resume/preview-chrome";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { useCompileStatus } from "#/hooks/use-compile-status";
import {
	exportDraftFn,
	parseExportFn,
	saveJobDesignFn,
} from "#/server/functions";
import type {
	ParseHealth,
	ReadyChecklist,
	ResumeDesign,
	ResumeDocument,
} from "#/shared";
import { FACE_LABEL } from "#/shared/faces";
import { defaultDesign } from "#/shared/schema/design";
import { docxPageBreakLabel, TEMPLATE_LABEL } from "#/shared/templates";

import { downloadBase64, failingCheckCount, useRefresh } from "./helpers";

export function PreviewPane({
	document,
	versionId,
	jobId,
	ready,
	checklist,
	profileDesign,
	applicationOverrides = false,
	fill = false,
}: {
	document: ResumeDocument | null;
	versionId?: string;
	jobId: string;
	ready: boolean;
	checklist?: ReadyChecklist;
	profileDesign?: ResumeDesign;
	applicationOverrides?: boolean;
	fill?: boolean;
}) {
	const exportDraft = useServerFn(exportDraftFn);
	const saveDesign = useServerFn(saveJobDesignFn);
	const parseExport = useServerFn(parseExportFn);
	const { compiling } = useCompileStatus();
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
	const [ats, setAts] = useState<ParseHealth | null>(null);
	const profile = profileDesign ?? defaultDesign();
	const left = checklist ? failingCheckCount(checklist) : 0;
	const paged = document ? { ...document, design } : null;
	const result = paged ? paginateDocument(paged, design) : null;

	useEffect(() => {
		if (incoming) setDesign(incoming);
	}, [incoming]);

	useEffect(() => {
		if (!versionId) return;
		let cancelled = false;
		const timer = window.setTimeout(() => {
			void parseExport({ data: { design, versionId } })
				.then((report) => {
					if (!cancelled) setAts(report);
				})
				.catch(() => {
					if (!cancelled) setAts(null);
				});
		}, 280);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [design, parseExport, versionId]);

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
		// Same three parts as the profile preview: fixed head, the page scrolls,
		// status and export pinned to the foot.
		<div className="preview-pane">
			<div className="preview-head">
				<div className="toolbar">
					{paged ? (
						<DesignPopover
							document={paged}
							design={design}
							result={result ?? paginateDocument(paged, design)}
							onChange={(next) => void commit(next)}
							scope="application"
							profileDesign={profile}
							applicationOverrides={applicationOverrides}
							ats={ats}
						/>
					) : null}
					<PaperToolbar
						zoom={zoom}
						onZoom={setZoom}
						paperSize={design.paperSize}
						onPaperSize={(paperSize) => void commit({ ...design, paperSize })}
					/>
				</div>
				<p className="m-0 text-[11px] text-[var(--ink-2)]">
					{TEMPLATE_LABEL[design.template]} ·{" "}
					{FACE_LABEL[design.typography.face]} · {design.typography.sizePt}pt ·{" "}
					{docxPageBreakLabel(design.typography.face)}
					{design.template === "sidebar"
						? " Word uses a borderless table — parsers often scramble the record."
						: ""}
				</p>
			</div>

			<div className="preview-scroll">
				<ResumePaper
					document={paged}
					design={design}
					zoom={zoom}
					culprits={result?.fit.culprits}
					focusedSourceId={focused}
					fill={fill}
					compiling={compiling}
				/>
			</div>

			<div className="preview-foot">
				{error ? (
					<Alert variant="destructive">
						<AlertTitle>Export failed</AlertTitle>
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
				{checklist ? (
					<StatusChip tone={left === 0 ? "ok" : "warn"}>
						{left === 0
							? "Clear to export"
							: `${left} ${left === 1 ? "check" : "checks"} left`}
					</StatusChip>
				) : null}
				<AtsChip report={ats} template={design.template} />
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
				<DocxExportNote
					design={design}
					onChange={(next) => void commit(next)}
				/>
				<div className="ml-auto flex items-center gap-2">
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
						{busy === "docx" ? "Exporting…" : "DOCX"}
					</Button>
				</div>
			</div>
		</div>
	);
}
