import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { ResumePaper } from "#/components/resume/paper";
import { Button } from "#/components/ui/button";
import {
	compileDraftFn,
	exportDraftFn,
	markDraftReadyFn,
	updateDraftBulletFn,
} from "#/server/functions";
import type { ResumeDocument, ResumeTemplate, SlopReport } from "#/shared";

type Draft = {
	id: string;
	document: ResumeDocument;
	ready: boolean;
	slop: SlopReport;
};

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

export function DraftPanel({
	jobId,
	draft,
	approved,
}: {
	jobId: string;
	draft: Draft | null;
	approved: boolean;
}) {
	const compileDraft = useServerFn(compileDraftFn);
	const updateBullet = useServerFn(updateDraftBulletFn);
	const markReady = useServerFn(markDraftReadyFn);
	const exportDraft = useServerFn(exportDraftFn);
	const router = useRouter();
	const [template, setTemplate] = useState<ResumeTemplate>("serif");
	const [rewrite, setRewrite] = useState(false);
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	if (!approved) {
		return (
			<section className="island-shell rounded-2xl p-5 text-sm">
				<p className="island-kicker">Tailored draft</p>
				<p className="mt-3 mb-0 text-[var(--sea-ink-soft)]">
					Approve the brief to compile a draft. Every line will cite evidence.
				</p>
			</section>
		);
	}

	return (
		<section className="island-shell rounded-2xl p-5">
			<p className="island-kicker">Tailored draft</p>
			<p className="mt-2 mb-4 text-sm text-[var(--sea-ink-soft)]">
				Compiled from the brief. Edits are rejected if they add numbers, tools,
				or posting language the bank does not support.
			</p>
			<div className="mb-4 flex flex-wrap items-center gap-2">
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
				<label className="ml-1 flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={rewrite}
						onChange={(event) => setRewrite(event.target.checked)}
					/>
					Constrained rewrite
				</label>
				<Button
					size="sm"
					className="btn-press"
					disabled={Boolean(busy)}
					onClick={async () => {
						try {
							setBusy("compile");
							setError(null);
							await compileDraft({
								data: { jobId, template, rewrite },
							});
							await router.invalidate();
						} catch (cause) {
							setError(
								cause instanceof Error ? cause.message : "Compile failed.",
							);
						} finally {
							setBusy(null);
						}
					}}
				>
					{busy === "compile" ? "Compiling…" : "Compile draft"}
				</Button>
			</div>

			{draft ? (
				<div className="grid gap-4">
					<SlopList slop={draft.slop} />
					{draft.document.experience.map((role) => (
						<div key={role.roleId} className="grid gap-3">
							<p className="m-0 text-sm font-medium">
								{role.title}, {role.employer}
							</p>
							{role.bullets.map((bullet) => (
								<form
									key={bullet.id}
									className="grid gap-2 rounded-lg border border-[var(--line)] p-3"
									onSubmit={async (event) => {
										event.preventDefault();
										const form = new FormData(event.currentTarget);
										try {
											setError(null);
											await updateBullet({
												data: {
													versionId: draft.id,
													bulletId: bullet.id,
													text: String(form.get("text") ?? ""),
													talkingPoint: String(form.get("talkingPoint") ?? ""),
												},
											});
											await router.invalidate();
										} catch (cause) {
											setError(
												cause instanceof Error
													? cause.message
													: "Edit rejected.",
											);
										}
									}}
								>
									<textarea
										name="text"
										defaultValue={bullet.text}
										className="min-h-16 w-full rounded-md border border-input bg-white/70 px-3 py-2 text-sm"
									/>
									<input
										name="talkingPoint"
										defaultValue={bullet.talkingPoint ?? ""}
										placeholder="Talking point for the interview"
										className="h-9 w-full rounded-md border border-input bg-white/70 px-3 text-sm"
									/>
									<p className="m-0 text-xs text-[var(--sea-ink-soft)]">
										Cites {bullet.evidenceIds.join(", ")}
									</p>
									<Button type="submit" size="sm" variant="outline">
										Save line
									</Button>
								</form>
							))}
						</div>
					))}
					<ResumePaper document={draft.document} template={template} />
					<div className="flex flex-wrap gap-2">
						<Button
							size="sm"
							className="btn-press"
							disabled={Boolean(busy)}
							onClick={async () => {
								await markReady({
									data: { versionId: draft.id, ready: !draft.ready },
								});
								await router.invalidate();
							}}
						>
							{draft.ready ? "Unmark ready" : "Mark ready"}
						</Button>
						<Button
							size="sm"
							variant="outline"
							className="btn-press"
							disabled={!draft.ready || Boolean(busy)}
							onClick={async () => {
								try {
									setBusy("pdf");
									const file = await exportDraft({
										data: { versionId: draft.id, format: "pdf" },
									});
									downloadBase64(file.filename, file.mime, file.base64);
								} catch (cause) {
									setError(
										cause instanceof Error ? cause.message : "Export failed.",
									);
								} finally {
									setBusy(null);
								}
							}}
						>
							PDF
						</Button>
						<Button
							size="sm"
							variant="outline"
							className="btn-press"
							disabled={!draft.ready || Boolean(busy)}
							onClick={async () => {
								try {
									setBusy("docx");
									const file = await exportDraft({
										data: { versionId: draft.id, format: "docx" },
									});
									downloadBase64(file.filename, file.mime, file.base64);
								} catch (cause) {
									setError(
										cause instanceof Error ? cause.message : "Export failed.",
									);
								} finally {
									setBusy(null);
								}
							}}
						>
							DOCX
						</Button>
					</div>
				</div>
			) : null}
			{error ? <p className="mt-3 text-sm text-[#8a3d32]">{error}</p> : null}
		</section>
	);
}

function SlopList({ slop }: { slop: SlopReport }) {
	if (
		slop.fingerprints.length === 0 &&
		slop.missingTalkingPoints.length === 0
	) {
		return <p className="m-0 text-sm">No slop fingerprints on this draft.</p>;
	}
	return (
		<div className="rounded-lg border border-[var(--line)] p-3 text-sm">
			<p className="field-label mb-2">Slop / JD overlap</p>
			<ul className="mt-0 mb-0 pl-5">
				{slop.fingerprints.map((item) => (
					<li key={`${item.kind}-${item.detail}`}>
						{item.kind}: {item.detail}
					</li>
				))}
				{slop.missingTalkingPoints.length > 0 ? (
					<li>
						{slop.missingTalkingPoints.length} line(s) missing a talking point.
					</li>
				) : null}
			</ul>
		</div>
	);
}
