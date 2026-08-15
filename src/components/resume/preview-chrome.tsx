import { useEffect, useMemo, useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { Button } from "#/components/ui/button";
import type { ResumeDesign, ResumeDocument } from "#/shared";
import { BUNDLED_METRICS } from "#/shared/metrics";
import {
	culpritLabel,
	formatFitMessage,
	type PaginateResult,
	suggestFit,
} from "#/shared/paginate";
import { type PaperSize, paperSizeLabel } from "#/shared/paper-size";
import { TEMPLATE_REGISTRY } from "#/shared/templates";

export function usePreviewMode() {
	const [mode, setMode] = useState<"closed" | "open" | "full">("closed");

	useEffect(() => {
		function onKey(event: KeyboardEvent) {
			if (
				(event.metaKey || event.ctrlKey) &&
				event.shiftKey &&
				event.key.toLowerCase() === "p"
			) {
				event.preventDefault();
				setMode((current) => (current === "full" ? "open" : "full"));
				return;
			}
			if (event.key === "Escape") {
				setMode((current) => (current === "full" ? "open" : current));
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	return [mode, setMode] as const;
}

export function PaperToolbar({
	paperSize,
	onPaperSize,
}: {
	paperSize: PaperSize;
	onPaperSize: (size: PaperSize) => void;
}) {
	return (
		<fieldset className="segmented" aria-label="Paper size">
			{(["letter", "a4"] as const).map((size) => (
				<Button
					key={size}
					type="button"
					size="sm"
					variant="secondary"
					onClick={() => onPaperSize(size)}
					aria-pressed={paperSize === size}
				>
					{paperSizeLabel(size)}
				</Button>
			))}
		</fieldset>
	);
}

export function FitReport({
	document,
	design,
	result,
	onApplyFit,
	onJump,
}: {
	document: ResumeDocument;
	design: ResumeDesign;
	result: PaginateResult;
	onApplyFit?: (design: ResumeDesign) => void;
	onJump?: (sourceId: string) => void;
}) {
	const maxPages = TEMPLATE_REGISTRY[design.template].maxPages;
	/* "Fits" is the resting state, not an achievement -- a solid-ink chip on
	   every render made the quietest fact on the screen the loudest thing on it. */
	const tone =
		result.fit.status === "fits"
			? "neutral"
			: result.fit.status === "tight"
				? "warn"
				: "bad";
	const showFixes =
		result.fit.status === "spills" || result.fit.status === "stranded";
	/* Searched only when the page is unsettled, and only once per setting: it
	   lays the document out again for each candidate it tries. */
	const remedy = useMemo(
		() => (showFixes ? suggestFit(document, design, BUNDLED_METRICS) : null),
		[showFixes, document, design],
	);

	return (
		<div className="grid gap-2">
			<StatusChip tone={tone}>{formatFitMessage(result, maxPages)}</StatusChip>
			{showFixes ? (
				<div className="grid gap-2">
					{result.fit.culprits.length > 0 ? (
						<ul className="m-0 grid list-none gap-1 p-0">
							{result.fit.culprits.map((id) => (
								<li key={id}>
									<Button
										type="button"
										size="sm"
										variant="ghost"
										onClick={() => onJump?.(id)}
									>
										{culpritLabel(document, id)}
									</Button>
								</li>
							))}
						</ul>
					) : null}
					{remedy && onApplyFit ? (
						<Button
							type="button"
							size="sm"
							variant="secondary"
							onClick={() => onApplyFit(remedy.design)}
						>
							{remedy.label}
						</Button>
					) : null}
				</div>
			) : null}
		</div>
	);
}
