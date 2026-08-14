import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AreaField, FormActions } from "#/components/field";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { applyImportFn, proposeImportFn } from "#/server/functions";
import type { ImportProposal } from "#/shared";

export const Route = createFileRoute("/_app/import")({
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
			<h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
				Read an existing resume
			</h1>
			<p className="mt-2 mb-6 max-w-xl text-[var(--ink-2)]">
				Accepts a resume PDF/DOCX, pasted text, or a JSON Resume file. Facts
				land unconfirmed — attest them in your profile before they compile.
			</p>

			<Card className="mb-6 shadow-none">
				<CardContent className="pt-0">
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
									cause instanceof Error
										? cause.message
										: "Could not read that.",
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
				</CardContent>
			</Card>

			{proposal ? (
				<Card className="shadow-none">
					<CardHeader>
						<CardTitle className="text-base">
							Proposal{source ? ` · ${source}` : ""}
						</CardTitle>
					</CardHeader>
					<CardContent>
						<p className="text-sm">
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
						<p className="text-sm">
							Skills: {proposal.skills.join(", ") || "—"}
						</p>
						<Button
							className="btn-press mt-3"
							disabled={busy}
							onClick={async () => {
								try {
									setBusy(true);
									await apply({ data: { proposal } });
									await navigate({ to: "/profile" });
								} catch (cause) {
									setError(
										cause instanceof Error
											? cause.message
											: "Could not import.",
									);
								} finally {
									setBusy(false);
								}
							}}
						>
							Add to profile as unconfirmed
						</Button>
					</CardContent>
				</Card>
			) : null}
			{error ? (
				<Alert variant="destructive" className="mt-4">
					<AlertTitle>Could not import</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
		</main>
	);
}
