import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ResumePaper } from "#/components/resume/paper";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { exportResumeFn } from "#/server/functions";
import type { Bank } from "#/shared/compile";
import { compileDocument } from "#/shared/compile";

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

export function PreviewPane({ bank }: { bank: Bank | null }) {
	const exportResume = useServerFn(exportResumeFn);
	const [busy, setBusy] = useState<"pdf" | "docx" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const document = bank ? compileDocument(bank, "serif") : null;

	async function runExport(format: "pdf" | "docx") {
		try {
			setBusy(format);
			setError(null);
			const file = await exportResume({ data: { format, template: "serif" } });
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
				<p className="m-0 text-[12px] text-[var(--ink-3)]">
					Standard · Source Serif · 10.5pt
				</p>
				<div className="flex flex-wrap gap-2">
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
			<ResumePaper document={document} template="serif" />
		</div>
	);
}
