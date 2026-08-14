import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AreaField, FormActions } from "#/components/field";
import { Button } from "#/components/ui/button";
import { applyImportFn, proposeImportFn } from "#/server/functions";
import type { ImportProposal } from "#/shared";

export const Route = createFileRoute("/app/import")({
	component: ImportPage,
});

function fileToBase64(file: File) {
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => {
			const result = String(reader.result ?? "");
			resolve(result.split(",")[1] ?? "");
		};
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

function ImportPage() {
	const propose = useServerFn(proposeImportFn);
	const apply = useServerFn(applyImportFn);
	const navigate = useNavigate();
	const [proposal, setProposal] = useState<ImportProposal | null>(null);
	const [source, setSource] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	return (
		<main className="page-wrap py-10">
			<p className="island-kicker">Import</p>
			<h1 className="display-title mt-2 mb-2 text-3xl">
				Read an existing resume
			</h1>
			<p className="mt-0 mb-6 max-w-xl text-[var(--sea-ink-soft)]">
				Accepts a resume PDF/DOCX, pasted text, or a JSON Resume file. Facts
				land unconfirmed — attest them in the bank before they compile.
			</p>

			<section className="island-shell mb-6 rounded-2xl p-5">
				<form
					className="field-grid"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = event.currentTarget;
						const data = new FormData(form);
						const file = (form.elements.namedItem("file") as HTMLInputElement)
							?.files?.[0];
						try {
							setBusy(true);
							setError(null);
							const result = await propose({
								data: {
									text: String(data.get("text") ?? ""),
									filename: file?.name,
									base64: file ? await fileToBase64(file) : undefined,
								},
							});
							setProposal(result.proposal);
							setSource(result.source);
						} catch (cause) {
							setError(
								cause instanceof Error ? cause.message : "Could not read that.",
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					<AreaField
						label="Paste text"
						name="text"
						placeholder="Resume text, LinkedIn export, or JSON Resume"
					/>
					<label className="block text-sm">
						<span className="field-label">File</span>
						<input
							name="file"
							type="file"
							accept=".pdf,.docx,.json,application/pdf,application/json"
						/>
					</label>
					<FormActions>
						<Button type="submit" className="btn-press" disabled={busy}>
							{busy ? "Reading…" : "Extract facts"}
						</Button>
					</FormActions>
				</form>
			</section>

			{proposal ? (
				<section className="island-shell rounded-2xl p-5">
					<p className="island-kicker">Proposal · {source}</p>
					<p className="mt-3 text-sm">
						{proposal.contact.fullName} · {proposal.contact.email}
					</p>
					<ul className="mt-3 pl-5 text-sm">
						{proposal.roles.map((role) => (
							<li key={`${role.employer}-${role.title}`}>
								{role.title}, {role.employer} ({role.startDate}
								{role.endDate ? ` - ${role.endDate}` : " - present"}) —{" "}
								{role.bullets.length} bullets
							</li>
						))}
					</ul>
					<p className="text-sm">Skills: {proposal.skills.join(", ") || "—"}</p>
					<Button
						className="btn-press mt-3"
						disabled={busy}
						onClick={async () => {
							try {
								setBusy(true);
								await apply({ data: { proposal } });
								await navigate({ to: "/app" });
							} catch (cause) {
								setError(
									cause instanceof Error ? cause.message : "Could not import.",
								);
							} finally {
								setBusy(false);
							}
						}}
					>
						Add to bank as unconfirmed
					</Button>
				</section>
			) : null}
			{error ? <p className="mt-4 text-sm text-[#8a3d32]">{error}</p> : null}
		</main>
	);
}
