import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { Field } from "#/components/field";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Textarea } from "#/components/ui/textarea";
import { useAutosave } from "#/hooks/use-autosave";
import {
	approveBriefFn,
	refreshBriefFn,
	saveBriefFn,
} from "#/server/functions";
import type { StrategyBrief } from "#/shared";
import type { Bank } from "#/shared/compile";

import { evidenceById, factLabel, useRefresh } from "./helpers";

type BriefDraft = {
	positioning: string;
	pageCount: 1 | 2;
};

export function BriefSection({
	jobId,
	brief,
	approved,
	bank,
}: {
	jobId: string;
	brief: StrategyBrief | null;
	approved: boolean;
	bank: Bank | null;
}) {
	const saveBrief = useServerFn(saveBriefFn);
	const approveBrief = useServerFn(approveBriefFn);
	const refreshBrief = useServerFn(refreshBriefFn);
	const refresh = useRefresh();
	const router = useRouter();
	const [actionError, setActionError] = useState<string | null>(null);
	const [busy, setBusy] = useState<"rebuild" | "approve" | null>(null);
	const [draft, setDraft] = useState<BriefDraft>({
		positioning: brief?.positioning ?? "",
		pageCount: brief?.pageCount ?? 1,
	});
	const lookup = evidenceById(bank);

	useEffect(() => {
		if (!brief) return;
		setDraft({
			positioning: brief.positioning,
			pageCount: brief.pageCount,
		});
	}, [brief, brief?.positioning, brief?.pageCount]);

	const { flush } = useAutosave({
		value: draft,
		ready: (next) => Boolean(brief) && next.positioning.trim().length > 0,
		commit: async (next) => {
			await saveBrief({
				data: {
					jobId,
					positioning: next.positioning,
					pageCount: next.pageCount,
				},
			});
			await refresh();
		},
	});

	if (!brief) {
		return (
			<section>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Brief
				</h1>
				<p className="mt-3 text-[14px] text-[var(--ink-2)]">
					No brief yet. Rebuild from your profile after contact details are
					saved.
				</p>
			</section>
		);
	}

	return (
		<section className="grid gap-6">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Brief
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{approved
						? "Approved. Rebuild if the profile has changed."
						: "Positioning autosaves. Approve when the strategy is right."}
				</p>
			</div>

			<div className="field-grid">
				<Field label="Positioning">
					<Textarea
						value={draft.positioning}
						onChange={(event) =>
							setDraft((current) => ({
								...current,
								positioning: event.target.value,
							}))
						}
						onBlur={() => void flush()}
					/>
				</Field>
				<Field label="Target length">
					<Select
						value={String(draft.pageCount)}
						onValueChange={(value) => {
							setDraft((current) => ({
								...current,
								pageCount: Number(value) as 1 | 2,
							}));
						}}
					>
						<SelectTrigger className="w-full" onBlur={() => void flush()}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="1">1 page</SelectItem>
							<SelectItem value="2">2 pages</SelectItem>
						</SelectContent>
					</Select>
				</Field>
			</div>

			<div className="grid gap-4 text-[14px] leading-[1.6]">
				<div>
					<p className="m-0 text-[12px] text-[var(--ink-2)]">
						Title on the page
					</p>
					<p className="m-0">
						{brief.titleStrategy.targetTitle} in the headline only. Historical
						titles stay as written.
					</p>
				</div>
				<div>
					<p className="m-0 text-[12px] text-[var(--ink-2)]">
						Lead with these facts
					</p>
					{brief.leadEvidenceIds.length === 0 ? (
						<p className="m-0 text-[var(--ink-2)]">
							No confirmed facts in the profile yet. Add facts there first.
						</p>
					) : (
						<ul className="mt-1 mb-0 grid gap-2 p-0">
							{brief.leadEvidenceIds.map((id) => {
								const hit = lookup.get(id);
								return (
									<li
										key={id}
										className="flex list-none items-start justify-between gap-3"
									>
										{hit ? (
											<span>
												{hit.item.action} {hit.item.object}
												<span className="text-[var(--ink-2)]">
													{" "}
													· {hit.role.employer}
												</span>
											</span>
										) : (
											<span className="font-semibold text-[var(--ink)]">
												This fact is no longer in your profile
											</span>
										)}
										<span className="shrink-0 font-mono text-[12px] text-[var(--ink-3)]">
											{factLabel(id)}
										</span>
									</li>
								);
							})}
						</ul>
					)}
				</div>
				<div>
					<p className="m-0 text-[12px] text-[var(--ink-2)]">
						Keyword placement
					</p>
					{brief.keywordPlan.length === 0 ? (
						<p className="m-0 text-[var(--ink-2)]">No keywords placed yet.</p>
					) : (
						<ul className="mt-1 mb-0 grid gap-1 p-0">
							{brief.keywordPlan.map((item) => (
								<li key={`${item.term}-${item.slot}`} className="list-none">
									{item.term}
									<span className="text-[var(--ink-2)]"> → {item.slot}</span>
								</li>
							))}
						</ul>
					)}
				</div>
				<div>
					<p className="m-0 text-[12px] text-[var(--ink-2)]">Omit</p>
					<p className="m-0">
						{brief.omit.length > 0
							? brief.omit.join(", ")
							: "Nothing obvious to drop."}
					</p>
				</div>
			</div>

			{actionError ? (
				<Alert variant="destructive">
					<AlertTitle>Could not update the brief</AlertTitle>
					<AlertDescription>{actionError}</AlertDescription>
				</Alert>
			) : null}

			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					variant="secondary"
					disabled={Boolean(busy)}
					onClick={async () => {
						try {
							setBusy("rebuild");
							setActionError(null);
							await refreshBrief({ data: { jobId } });
							await refresh();
						} catch (cause) {
							setActionError(
								cause instanceof Error
									? cause.message
									: "Could not rebuild the brief.",
							);
						} finally {
							setBusy(null);
						}
					}}
				>
					{busy === "rebuild" ? "Rebuilding…" : "Rebuild from profile"}
				</Button>
				<Button
					type="button"
					disabled={Boolean(busy) || approved}
					onClick={async () => {
						try {
							setBusy("approve");
							setActionError(null);
							await flush();
							await approveBrief({ data: { jobId } });
							await router.navigate({
								to: "/applications/$applicationId",
								params: { applicationId: jobId },
								search: { section: "draft" },
							});
							await refresh();
						} catch (cause) {
							setActionError(
								cause instanceof Error
									? cause.message
									: "Could not approve the brief.",
							);
						} finally {
							setBusy(null);
						}
					}}
				>
					{approved
						? "Approved"
						: busy === "approve"
							? "Approving…"
							: "Approve"}
				</Button>
				<Button asChild variant="ghost">
					<Link to="/profile" search={{ section: "experience" }}>
						Open profile
					</Link>
				</Button>
			</div>
		</section>
	);
}
