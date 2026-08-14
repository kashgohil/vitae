import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { useCompileStatus } from "#/hooks/use-compile-status";
import { compileDraftFn } from "#/server/functions";
import type { Audit, ReadyChecklist, ResumeDocument } from "#/shared";
import type { Bank } from "#/shared/compile";

import { DraftLine } from "./draft-line";
import { evidenceById, useRefresh } from "./helpers";

type Draft = {
	id: string;
	document: ResumeDocument;
	ready: boolean;
	audit: Audit;
	checklist: ReadyChecklist;
};

export function DraftSection({
	jobId,
	draft,
	approved,
	bank,
	rawJd,
}: {
	jobId: string;
	draft: Draft | null;
	approved: boolean;
	bank: Bank | null;
	rawJd: string;
}) {
	const compileDraft = useServerFn(compileDraftFn);
	const refresh = useRefresh();
	const { setCompiling } = useCompileStatus();
	const [rewrite, setRewrite] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const lookup = evidenceById(bank);
	const design = draft?.document.design;

	if (!approved) {
		return (
			<section>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Draft
				</h1>
				<Empty className="mt-6 border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>Approve the brief first</EmptyTitle>
						<EmptyDescription>
							Every line will cite a confirmed fact. The brief has to be
							approved before a draft can be compiled.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			</section>
		);
	}

	return (
		<section className="grid gap-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
						Draft
					</h1>
					<p className="mt-1 text-[14px] text-[var(--ink-2)]">
						Compiled from the brief. Edits that add a number, tool, or posting
						phrase your profile does not support are refused in place.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-center gap-2 text-[13px] font-medium tracking-[-0.006em]">
						<Checkbox
							id="tighten-wording"
							checked={rewrite}
							onCheckedChange={(checked) => setRewrite(checked === true)}
						/>
						<label htmlFor="tighten-wording">Tighten wording</label>
					</div>
					<Button
						type="button"
						disabled={busy}
						onClick={async () => {
							try {
								setBusy(true);
								setCompiling(true);
								setError(null);
								await compileDraft({
									data: { jobId, design, rewrite },
								});
								await refresh();
							} catch (cause) {
								setError(
									cause instanceof Error ? cause.message : "Compile failed.",
								);
							} finally {
								setBusy(false);
								setCompiling(false);
							}
						}}
					>
						{busy ? "Compiling…" : draft ? "Recompile" : "Compile draft"}
					</Button>
				</div>
			</div>

			{error ? (
				<Alert variant="destructive">
					<AlertTitle>Could not compile</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			{draft ? (
				<div className="grid gap-6">
					{draft.document.experience.map((role) => (
						<div key={role.roleId} className="grid gap-3">
							<div className="flex items-baseline justify-between gap-3">
								<h2 className="m-0 text-[16px] leading-[1.4] font-semibold tracking-[-0.014em]">
									{role.title}, {role.employer}
								</h2>
								<span className="tabular-nums text-[12px] text-[var(--ink-3)]">
									{role.bullets.length}{" "}
									{role.bullets.length === 1 ? "line" : "lines"}
								</span>
							</div>
							{role.bullets.map((bullet) => (
								<DraftLine
									key={bullet.id}
									versionId={draft.id}
									bullet={bullet}
									evidence={lookup.get(bullet.evidenceIds[0] ?? "")?.item}
									jd={rawJd}
								/>
							))}
						</div>
					))}
				</div>
			) : (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No draft yet</EmptyTitle>
						<EmptyDescription>
							Compile a draft from the approved brief. Every line will cite a
							confirmed fact.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}
		</section>
	);
}
