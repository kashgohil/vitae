import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Separator } from "#/components/ui/separator";
import { cn } from "#/lib/utils";
import { applyImportFn } from "#/server/functions";
import type {
	ImportExtractor,
	ImportItemDecision,
	ImportProposal,
	ImportReviewItem,
} from "#/shared";
import {
	extractorLabel,
	flattenProposal,
	rewriteImportText,
	sectionProgress,
	sectionTitle,
} from "#/shared/import-review";

type RowState = ImportItemDecision & { applied?: boolean };

export function ImportReviewQueue({
	proposal,
	sourceText,
	extractor,
	filename,
	onClose,
}: {
	proposal: ImportProposal;
	sourceText: string;
	extractor: ImportExtractor;
	filename?: string;
	onClose: () => void;
}) {
	const items = flattenProposal(proposal, sourceText);
	const apply = useServerFn(applyImportFn);
	const navigate = useNavigate();
	const [cursor, setCursor] = useState(0);
	const [decisions, setDecisions] = useState<Record<string, RowState>>({});
	const [fixing, setFixing] = useState<"rewrite" | "baseline" | null>(null);
	const [draft, setDraft] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const listRef = useRef<HTMLUListElement>(null);
	const current = items[cursor];
	const progress = sectionProgress(items, decisions);
	const reviewed = Object.keys(decisions).length;

	useEffect(() => {
		listRef.current
			?.querySelector(`[data-index="${cursor}"]`)
			?.scrollIntoView({ block: "nearest" });
	}, [cursor]);

	useEffect(() => {
		function onKey(event: KeyboardEvent) {
			if (event.defaultPrevented) return;
			const target = event.target as HTMLElement | null;
			const typing =
				target?.tagName === "INPUT" ||
				target?.tagName === "TEXTAREA" ||
				target?.isContentEditable;
			if (event.key === "Escape") {
				if (document.querySelector('[role="dialog"]')) return;
				event.preventDefault();
				if (fixing) {
					setFixing(null);
					return;
				}
				void finish();
				return;
			}
			if (typing) return;
			if (event.key === "j" || event.key === "J" || event.key === "ArrowDown") {
				event.preventDefault();
				setCursor((index) => Math.min(items.length - 1, index + 1));
			}
			if (event.key === "k" || event.key === "K" || event.key === "ArrowUp") {
				event.preventDefault();
				setCursor((index) => Math.max(0, index - 1));
			}
			if (event.key === "c" || event.key === "C") {
				event.preventDefault();
				void decide("confirm");
			}
			if (event.key === "x" || event.key === "X") {
				event.preventDefault();
				void decide("skip");
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	function mark(id: string, decision: RowState) {
		setDecisions((current) => ({ ...current, [id]: decision }));
	}

	function advanceFrom(id: string) {
		const index = items.findIndex((item) => item.id === id);
		const nextOpen = items.findIndex(
			(item, itemIndex) => itemIndex > index && !decisions[item.id],
		);
		if (nextOpen >= 0) {
			setCursor(nextOpen);
			return;
		}
		const earlier = items.findIndex(
			(item) => !decisions[item.id] && item.id !== id,
		);
		if (earlier >= 0) setCursor(earlier);
	}

	async function decide(
		action: ImportItemDecision["action"],
		item: ImportReviewItem | undefined = current,
		extra?: Pick<ImportItemDecision, "text" | "baseline">,
	) {
		if (!item || busy) return;
		mark(item.id, { action, ...extra });
		setFixing(null);
		advanceFrom(item.id);
	}

	async function finish() {
		if (busy) return;
		try {
			setBusy(true);
			setError(null);
			await apply({
				data: {
					proposal,
					decisions,
				},
			});
			await navigate({ to: "/profile", search: { section: "experience" } });
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not import.");
			setBusy(false);
		}
	}

	if (items.length === 0) {
		return (
			<div className="import-workspace">
				<nav className="import-rail" aria-label="Import sections">
					<p className="px-2.5 text-[12px] text-[var(--ink-2)]">Import</p>
				</nav>
				<main className="import-editor">
					<p className="text-[14px] text-[var(--ink-2)]">
						Nothing could be extracted from that file.
					</p>
					<Button className="mt-4" type="button" onClick={onClose}>
						Try another file
					</Button>
				</main>
			</div>
		);
	}

	const activeSection = current?.section ?? progress[0]?.section;
	const allReviewed = reviewed === items.length;

	return (
		<div className="import-workspace">
			<nav className="import-rail" aria-label="Import sections">
				<p className="px-2.5 text-[12px] text-[var(--ink-2)]">Import</p>
				{progress.map((entry) => {
					const done = entry.done === entry.total;
					return (
						<button
							key={entry.section}
							type="button"
							className={cn(
								"flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)]",
								activeSection === entry.section &&
									"bg-[var(--surface-2)] text-[var(--ink)]",
							)}
							onClick={() => {
								const first = items.findIndex(
									(item) => item.section === entry.section,
								);
								if (first >= 0) setCursor(first);
							}}
						>
							{sectionTitle(entry.section)}
							<span
								className={cn(
									"tabular-nums text-[12px]",
									done
										? "text-[var(--ok)]"
										: entry.done > 0
											? "text-[var(--warn)]"
											: "text-[var(--ink-3)]",
								)}
							>
								<span aria-hidden>{done ? "✓ " : ""}</span>
								{entry.done}/{entry.total}
							</span>
						</button>
					);
				})}
				<Separator className="my-2" />
				<p className="px-2.5 text-[12px] leading-[1.5] text-[var(--ink-2)]">
					{filename ?? "Pasted text"}
					<br />
					{extractorLabel(extractor)}
				</p>
				<p className="import-rail-foot mt-auto px-2.5 pt-4 text-[12px] text-[var(--ink-2)] tabular-nums">
					{reviewed} of {items.length} reviewed
				</p>
			</nav>
			<main className="import-editor">
				<div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--hairline)] pb-4">
					<div>
						<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
							{current?.kind === "role" || current?.kind === "bullet"
								? current.label
								: sectionTitle(current?.section ?? "contact")}
						</h1>
						<p className="mt-1 mb-0 text-[14px] text-[var(--ink-2)]">
							Confirm what you can defend. Anything you skip is kept as
							unconfirmed.
						</p>
					</div>
					<p className="m-0 flex flex-wrap gap-1.5 text-[12px] text-[var(--ink-2)]">
						<Kbd>J</Kbd>/<Kbd>K</Kbd>
						<Kbd>C confirm</Kbd>
						<Kbd>X skip</Kbd>
						<Kbd>Esc</Kbd>
					</p>
				</div>

				<ul ref={listRef} className="m-0 grid list-none gap-0 p-0">
					{items.map((item, index) => (
						<ReviewRow
							key={item.id}
							item={item}
							index={index}
							current={index === cursor}
							decision={decisions[item.id]}
							fixing={index === cursor ? fixing : null}
							draft={draft}
							onDraft={setDraft}
							onFocus={() => {
								setCursor(index);
								setFixing(null);
							}}
							onConfirm={() => void decide("confirm", item)}
							onSkip={() => void decide("skip", item)}
							onDiscard={() => void decide("discard", item)}
							onStartFix={(kind) => {
								setCursor(index);
								setFixing(kind);
								setDraft(
									kind === "rewrite" ? rewriteImportText(item.value) : "",
								);
							}}
							onApplyFix={(kind) => {
								if (kind === "rewrite") {
									void decide("confirm", item, { text: draft });
								} else {
									void decide("confirm", item, { baseline: draft });
								}
							}}
							onCancelFix={() => setFixing(null)}
						/>
					))}
				</ul>

				{error ? (
					<Alert variant="destructive" className="mt-4">
						<AlertTitle>Could not import</AlertTitle>
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}

				<div className="mt-6 flex flex-wrap items-center gap-2">
					<Button type="button" disabled={busy} onClick={() => void finish()}>
						{busy
							? "Adding to profile…"
							: allReviewed
								? "Add to profile"
								: "Skip the rest and add"}
					</Button>
					<Button type="button" variant="ghost" onClick={onClose}>
						Start over
					</Button>
				</div>
			</main>
		</div>
	);
}

function Kbd({ children }: { children: string }) {
	return (
		<kbd className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-2)] px-1.5 py-0.5 font-sans text-[11px] font-medium tracking-[-0.006em]">
			{children}
		</kbd>
	);
}

function ReviewRow({
	item,
	index,
	current,
	decision,
	fixing,
	draft,
	onDraft,
	onFocus,
	onConfirm,
	onSkip,
	onDiscard,
	onStartFix,
	onApplyFix,
	onCancelFix,
}: {
	item: ImportReviewItem;
	index: number;
	current: boolean;
	decision?: RowState;
	fixing: "rewrite" | "baseline" | null;
	draft: string;
	onDraft: (value: string) => void;
	onFocus: () => void;
	onConfirm: () => void;
	onSkip: () => void;
	onDiscard: () => void;
	onStartFix: (kind: "rewrite" | "baseline") => void;
	onApplyFix: (kind: "rewrite" | "baseline") => void;
	onCancelFix: () => void;
}) {
	const status = decision?.action;
	const glyph =
		status === "confirm"
			? "✓"
			: status === "skip"
				? "○"
				: status === "discard"
					? "✕"
					: current
						? "›"
						: "○";
	const glyphClass =
		status === "confirm"
			? "text-[var(--ok)]"
			: status === "discard"
				? "text-[var(--bad)]"
				: current
					? "text-[var(--brand)]"
					: "text-[var(--ink-3)]";

	return (
		<li
			data-index={index}
			data-current={current || undefined}
			className={cn(
				"grid gap-2 border-b border-[var(--hairline)] px-1 py-3",
				current && "bg-[var(--surface-2)]",
			)}
		>
			<div className="flex items-start gap-3">
				<span
					className={cn("mt-0.5 w-4 text-center text-[13px]", glyphClass)}
					aria-hidden
				>
					{glyph}
				</span>
				<span className="sr-only">
					{status === "confirm"
						? "Confirmed"
						: status === "skip"
							? "Skipped, kept unconfirmed"
							: status === "discard"
								? "Discarded"
								: current
									? "Current row"
									: "Not reviewed"}
				</span>
				<button
					type="button"
					className="min-w-0 flex-1 text-left"
					onClick={onFocus}
				>
					<p className="m-0 text-[14px] leading-[1.6] text-[var(--ink)]">
						{decision?.text ?? item.value}
					</p>
					{item.sourceLine ? (
						<p className="mt-1 mb-0 text-[12px] text-[var(--ink-2)]">
							source: “{item.sourceLine}”
						</p>
					) : (
						<p className="mt-1 mb-0 text-[12px] text-[var(--ink-3)]">
							Extracted text — no matching source line.
						</p>
					)}
					{item.flag && !status ? (
						<p className="mt-1 mb-0 text-[12px] text-[var(--warn)]">
							{item.flag.reason}
						</p>
					) : null}
					{status === "confirm" ? (
						<p className="mt-1 mb-0 text-[12px] text-[var(--ok)]">
							confirmed just now
						</p>
					) : null}
					{status === "skip" ? (
						<p className="mt-1 mb-0 text-[12px] text-[var(--ink-2)]">
							kept unconfirmed
						</p>
					) : null}
					{status === "discard" ? (
						<p className="mt-1 mb-0 text-[12px] text-[var(--bad)]">discarded</p>
					) : null}
				</button>
				<div className="flex shrink-0 flex-wrap justify-end gap-1">
					{status ? (
						<span className="text-[12px] text-[var(--ink-2)]">
							{status === "confirm"
								? "Added"
								: status === "skip"
									? "Skipped"
									: "Dropped"}
						</span>
					) : item.flag?.fix === "rewrite" ? (
						<>
							<Button
								type="button"
								size="sm"
								variant="secondary"
								onClick={() => onStartFix("rewrite")}
							>
								Rewrite
							</Button>
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={onDiscard}
							>
								Discard
							</Button>
						</>
					) : item.flag?.fix === "baseline" ? (
						<>
							<Button
								type="button"
								size="sm"
								variant="secondary"
								onClick={() => onStartFix("baseline")}
							>
								Add baseline
							</Button>
							<Button type="button" size="sm" variant="ghost" onClick={onSkip}>
								Skip
							</Button>
						</>
					) : (
						<>
							<Button type="button" size="sm" onClick={onConfirm}>
								Confirm
							</Button>
							<Button type="button" size="sm" variant="ghost" onClick={onSkip}>
								Skip
							</Button>
						</>
					)}
				</div>
			</div>
			{current && fixing ? (
				<div className="ml-7 grid gap-2">
					<Input
						value={draft}
						onChange={(event) => onDraft(event.target.value)}
						aria-label={fixing === "rewrite" ? "Rewritten line" : "Baseline"}
						placeholder={
							fixing === "rewrite"
								? "Plain language, no resume-guide verbs"
								: "What it was before"
						}
					/>
					<div className="flex gap-2">
						<Button
							type="button"
							size="sm"
							disabled={!draft.trim()}
							onClick={() => onApplyFix(fixing)}
						>
							{fixing === "rewrite" ? "Use rewrite" : "Save baseline"}
						</Button>
						<Button
							type="button"
							size="sm"
							variant="ghost"
							onClick={onCancelFix}
						>
							Cancel
						</Button>
					</div>
				</div>
			) : null}
		</li>
	);
}
