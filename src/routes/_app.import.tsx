import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { AreaField, Field } from "#/components/field";
import { ImportReviewQueue } from "#/components/import/review-queue";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { proposeImportFn } from "#/server/functions";
import type { ImportExtractor, ImportProposal } from "#/shared";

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

type ProposalState = {
	proposal: ImportProposal;
	extractor: ImportExtractor;
	filename?: string;
	sourceText: string;
};

function ImportPage() {
	const propose = useServerFn(proposeImportFn);
	const [review, setReview] = useState<ProposalState | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (review) {
		return (
			<ImportReviewQueue
				proposal={review.proposal}
				sourceText={review.sourceText}
				extractor={review.extractor}
				filename={review.filename}
				onClose={() => setReview(null)}
			/>
		);
	}

	return (
		<main className="page-wrap py-10">
			<h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
				Read an existing resume
			</h1>
			<p className="mt-2 mb-6 max-w-xl text-[14px] text-[var(--ink-2)]">
				Accepts a resume PDF/DOCX, pasted text, or a JSON Resume file. You
				review each extracted fact before it lands in your profile.
			</p>

			<section className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-5">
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
							setReview({
								proposal: result.proposal,
								extractor: result.extractor,
								filename: result.filename ?? file?.name,
								sourceText: result.sourceText,
							});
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
					<Field label="File">
						<Input
							name="file"
							type="file"
							accept=".pdf,.docx,.json,application/pdf,application/json"
						/>
					</Field>
					<Button type="submit" disabled={busy}>
						{busy ? "Reading…" : "Extract facts"}
					</Button>
				</form>
			</section>
			{error ? (
				<Alert variant="destructive" className="mt-4">
					<AlertTitle>Could not import</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
		</main>
	);
}
