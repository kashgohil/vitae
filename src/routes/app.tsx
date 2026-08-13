import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import {
	ContactForm,
	ExperienceList,
	ExtraLists,
} from "#/components/editor/forms";
import { ResumePaper } from "#/components/resume/paper";
import { ParsePanel } from "#/components/resume/parse-panel";
import { Button } from "#/components/ui/button";
import {
	exportResumeFn,
	getBankFn,
	getSessionFn,
	parseExportFn,
} from "#/server/functions";
import type { ParseHealth, ResumeTemplate } from "#/shared";
import { compileDocument } from "#/shared/compile";

export const Route = createFileRoute("/app")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		if (!session) {
			throw redirect({ to: "/sign-in" });
		}
	},
	loader: () => getBankFn(),
	component: AppPage,
});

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

function AppPage() {
	const { bank } = Route.useLoaderData();
	const exportResume = useServerFn(exportResumeFn);
	const parseExport = useServerFn(parseExportFn);
	const [template, setTemplate] = useState<ResumeTemplate>("serif");
	const [report, setReport] = useState<ParseHealth | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const document = bank ? compileDocument(bank, template) : null;

	async function runExport(format: "pdf" | "docx") {
		try {
			setBusy(format);
			setError(null);
			const file = await exportResume({ data: { format, template } });
			downloadBase64(file.filename, file.mime, file.base64);
			if (format === "pdf") {
				setReport(await parseExport({ data: { template } }));
			}
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Export failed.");
		} finally {
			setBusy(null);
		}
	}

	return (
		<main className="page-wrap editor-layout">
			<div className="grid gap-4">
				<div>
					<p className="island-kicker">Evidence bank</p>
					<h1 className="display-title mt-2 mb-1 text-3xl">Write the facts</h1>
					<p className="mt-0 max-w-xl text-[var(--sea-ink-soft)]">
						Nothing is invented. Confirmed evidence becomes the page. Dates stay
						YYYY-MM so parsers can calculate tenure.
					</p>
				</div>
				<ContactForm bank={bank} />
				<ExperienceList bank={bank} />
				<ExtraLists bank={bank} />
			</div>

			<aside className="paper-column grid gap-3">
				<div className="island-shell rounded-2xl p-4">
					<p className="island-kicker">Export</p>
					<div className="mt-3 flex flex-wrap gap-2">
						<button
							type="button"
							className={`rounded-full border px-3 py-1 text-sm ${template === "serif" ? "border-[var(--lagoon-deep)] bg-white" : "border-[var(--line)]"}`}
							onClick={() => setTemplate("serif")}
						>
							Serif
						</button>
						<button
							type="button"
							className={`rounded-full border px-3 py-1 text-sm ${template === "sans" ? "border-[var(--lagoon-deep)] bg-white" : "border-[var(--line)]"}`}
							onClick={() => setTemplate("sans")}
						>
							Sans
						</button>
					</div>
					<div className="mt-3 flex flex-wrap gap-2">
						<Button
							size="sm"
							className="btn-press"
							disabled={Boolean(busy) || !bank}
							onClick={() => void runExport("pdf")}
						>
							{busy === "pdf" ? "Exporting…" : "PDF"}
						</Button>
						<Button
							size="sm"
							variant="outline"
							className="btn-press"
							disabled={Boolean(busy) || !bank}
							onClick={() => void runExport("docx")}
						>
							{busy === "docx" ? "Exporting…" : "DOCX"}
						</Button>
						<Button
							size="sm"
							variant="ghost"
							disabled={Boolean(busy) || !bank}
							onClick={async () => {
								try {
									setBusy("parse");
									setReport(await parseExport({ data: { template } }));
								} catch (cause) {
									setError(
										cause instanceof Error ? cause.message : "Parse failed.",
									);
								} finally {
									setBusy(null);
								}
							}}
						>
							{busy === "parse" ? "Reading…" : "Parse check"}
						</Button>
					</div>
					{error ? (
						<p className="mt-3 text-sm text-[#8a3d32]">{error}</p>
					) : null}
				</div>
				<ResumePaper document={document} template={template} />
				<ParsePanel report={report} />
			</aside>
		</main>
	);
}
