import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Field } from "#/components/field";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { useAutosave } from "#/hooks/use-autosave";
import { cn } from "#/lib/utils";
import { updateDraftBulletFn } from "#/server/functions";
import type { Evidence, ResumeBullet } from "#/shared";

import {
	factLabel,
	lineProblem,
	parseRewriteProblem,
	type RewriteProblem,
	useRefresh,
} from "./helpers";

type LineDraft = {
	text: string;
	talkingPoint: string;
};

export function DraftLine({
	versionId,
	bullet,
	evidence,
	jd,
}: {
	versionId: string;
	bullet: ResumeBullet;
	evidence?: Evidence;
	jd: string;
}) {
	const updateBullet = useServerFn(updateDraftBulletFn);
	const refresh = useRefresh();
	const [draft, setDraft] = useState<LineDraft>({
		text: bullet.text,
		talkingPoint: bullet.talkingPoint ?? "",
	});
	const [serverProblem, setServerProblem] = useState<RewriteProblem | null>(
		null,
	);

	const problem = lineProblem(draft.text, evidence, jd) ?? serverProblem;
	const factId = bullet.evidenceIds[0];

	const { flush } = useAutosave({
		value: draft,
		ready: (next) => lineProblem(next.text, evidence, jd) === null,
		commit: async (next) => {
			try {
				await updateBullet({
					data: {
						versionId,
						bulletId: bullet.id,
						text: next.text,
						talkingPoint: next.talkingPoint,
					},
				});
				setServerProblem(null);
				await refresh();
			} catch (cause) {
				const message =
					cause instanceof Error ? cause.message : "Edit rejected.";
				const parsed = parseRewriteProblem(message);
				setServerProblem(parsed);
				if (parsed.kind !== "unknown") return;
				throw cause;
			}
		},
	});

	function patch(partial: Partial<LineDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
		if (partial.text !== undefined) setServerProblem(null);
	}

	const missingTalkingPoint = !draft.talkingPoint.trim() && !problem;
	const rejected = Boolean(problem);

	return (
		<article
			id={`line-${bullet.id}`}
			className={cn(
				"grid gap-3 rounded-[10px] border p-3",
				rejected
					? "border-[var(--bad)] bg-[var(--bad-wash)]"
					: missingTalkingPoint
						? "border-[var(--warn)]"
						: "border-[var(--hairline)]",
			)}
		>
			<div className="flex items-start gap-3">
				<span
					className={cn(
						"mt-1 text-[13px]",
						rejected
							? "text-[var(--bad)]"
							: missingTalkingPoint
								? "text-[var(--warn)]"
								: "text-[var(--ok)]",
					)}
					aria-hidden
				>
					{rejected ? "✕" : missingTalkingPoint ? "○" : "✓"}
				</span>
				<span className="sr-only">
					{rejected
						? "Rejected"
						: missingTalkingPoint
							? "No talking point"
							: "Saved"}
				</span>
				<div className="min-w-0 flex-1">
					<Field label="Line">
						<Textarea
							value={draft.text}
							onChange={(event) => patch({ text: event.target.value })}
							onBlur={() => void flush()}
							aria-invalid={rejected || undefined}
						/>
					</Field>
				</div>
				<span className="shrink-0 font-mono text-[12px] text-[var(--ink-3)]">
					{factId ? factLabel(factId) : "—"}
				</span>
			</div>

			{problem ? (
				<Alert variant="destructive">
					<AlertTitle className="line-clamp-none">{problem.title}</AlertTitle>
					<AlertDescription>
						<p>
							{problem.body}
							{factId ? (
								<>
									{" "}
									Cited fact{" "}
									<span className="font-mono">{factLabel(factId)}</span>.
								</>
							) : null}
						</p>
						<div className="mt-2 flex flex-wrap gap-2">
							{problem.kind === "number" && factId ? (
								<Button asChild size="sm" variant="secondary">
									<Link
										to="/profile"
										search={{ section: "experience" }}
										hash={`fact-${factId}`}
									>
										Add {problem.span} to the fact
									</Link>
								</Button>
							) : null}
							{problem.kind === "no-evidence" ? (
								<Button asChild size="sm" variant="secondary">
									<Link to="/profile" search={{ section: "experience" }}>
										Add a fact
									</Link>
								</Button>
							) : null}
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={() => {
									patch({ text: bullet.text });
									setServerProblem(null);
								}}
							>
								Drop the claim
							</Button>
						</div>
					</AlertDescription>
				</Alert>
			) : null}

			{missingTalkingPoint ? (
				<p className="m-0 pl-6 text-[12px] text-[var(--warn)]">
					No talking point yet — needed before export.
				</p>
			) : null}

			<Field label="Talking point">
				<Input
					value={draft.talkingPoint}
					onChange={(event) => patch({ talkingPoint: event.target.value })}
					onBlur={() => void flush()}
					placeholder="What you would say in the interview"
				/>
			</Field>
		</article>
	);
}
