import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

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
import {
	exportResumeFn,
	parseExportFn,
	saveProfileDesignFn,
} from "#/server/functions";
import type { ParseHealth, ResumeDesign } from "#/shared";
import type { Bank } from "#/shared/compile";
import { compileDocument } from "#/shared/compile";
import { FACE_LABEL } from "#/shared/faces";
import { defaultDesign } from "#/shared/schema/design";
import { docxPageBreakLabel, TEMPLATE_LABEL } from "#/shared/templates";

import { useRefresh } from "./helpers";

function downloadBase64(filename: string, mime: string, base64: string) {
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const blob = new Blob([bytes], { type: mime });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	URL.revokeObjectURL(url);
}

export function PreviewPane({
	bank,
	fill = false,
}: {
	bank: Bank | null;
	fill?: boolean;
}) {
	const exportResume = useServerFn(exportResumeFn);
	const saveDesign = useServerFn(saveProfileDesignFn);
	const parseExport = useServerFn(parseExportFn);
	const refresh = useRefresh();
	const incoming = bank?.profile.design;
	const [design, setDesign] = useState<ResumeDesign>(
		() => incoming ?? defaultDesign(),
	);
	const [zoom, setZoom] = useState<PaperZoom>("fit");
	const [focused, setFocused] = useState<string | null>(null);
	const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [ats, setAts] = useState<ParseHealth | null>(null);
	const compiled = bank ? compileDocument(bank, design) : null;
	const result = compiled ? paginateDocument(compiled, design) : null;

	useEffect(() => {
		if (incoming) setDesign(incoming);
	}, [incoming]);

	useEffect(() => {
		if (!bank) return;
		let cancelled = false;
		const timer = window.setTimeout(() => {
			void parseExport({ data: { design } })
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
	}, [bank, design, parseExport]);

	async function commit(next: ResumeDesign) {
		setDesign(next);
		if (!bank) return;
		await saveDesign({ data: { design: next } });
		await refresh();
	}

	async function runExport(format: "pdf" | "docx") {
		try {
			setBusy(format);
			setError(null);
			const file = await exportResume({ data: { format, design } });
			downloadBase64(file.filename, file.mime, file.base64);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Export failed.");
		} finally {
			setBusy(null);
		}
	}

	function jump(sourceId: string) {
		setFocused(sourceId);
		document
			.getElementById(`paper-${sourceId}`)
			?.scrollIntoView({ block: "center" });
		const role = document.getElementById(`role-${sourceId}`);
		role?.scrollIntoView({ block: "center" });
	}

	return (
		// No explicit width: the column is max-content, so it sizes to the page
		// plus the scroll gutter without either being hard-coded here.
		<div className="preview-pane">
			<div className="preview-head">
				<div className="toolbar">
					{compiled ? (
						<DesignPopover
							document={compiled}
							design={design}
							result={result ?? paginateDocument(compiled, design)}
							onChange={(next) => void commit(next)}
							scope="profile"
							profileDesign={design}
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
					document={compiled}
					design={design}
					zoom={zoom}
					culprits={result?.fit.culprits}
					focusedSourceId={focused}
					fill={fill}
				/>
			</div>

			{/* What the page is, then what is wrong with it, then how to send it. */}
			<div className="preview-foot">
				{error ? (
					<Alert variant="destructive">
						<AlertTitle>Export failed</AlertTitle>
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
				<AtsChip report={ats} template={design.template} />
				{compiled && result ? (
					<FitReport
						document={compiled}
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
				{/* Not segmented: these two do not share a depth device, and a floating
				    button's shadow lands on whatever it shares an edge with. */}
				<div className="ml-auto flex items-center gap-2">
					<Button
						size="sm"
						disabled={Boolean(busy) || !bank}
						onClick={() => void runExport("pdf")}
					>
						{busy === "pdf" ? "Exporting…" : "Export PDF"}
					</Button>
					<Button
						size="sm"
						variant="secondary"
						disabled={Boolean(busy) || !bank}
						onClick={() => void runExport("docx")}
					>
						{busy === "docx" ? "Exporting…" : "DOCX"}
					</Button>
				</div>
			</div>
		</div>
	);
}
