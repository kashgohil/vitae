import { useEffect, useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { Button } from "#/components/ui/button";
import type { ResumeDesign, ResumeDocument } from "#/shared";
import {
	culpritLabel,
	formatFitMessage,
	nextTighterLeading,
	type PaginateResult,
} from "#/shared/paginate";
import { type PaperSize, paperSizeLabel } from "#/shared/paper-size";
import { TEMPLATE_REGISTRY } from "#/shared/templates";

import type { PaperZoom } from "./paper";

const ZOOM_OPTIONS: Array<{ value: PaperZoom; label: string }> = [
	{ value: "fit", label: "Fit" },
	{ value: 1, label: "100%" },
	{ value: 1.5, label: "150%" },
];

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
	zoom,
	onZoom,
	paperSize,
	onPaperSize,
}: {
	zoom: PaperZoom;
	onZoom: (zoom: PaperZoom) => void;
	paperSize: PaperSize;
	onPaperSize: (size: PaperSize) => void;
}) {
	return (
		<>
			<fieldset className="segmented" aria-label="Zoom">
				{ZOOM_OPTIONS.map((option) => (
					<Button
						key={String(option.value)}
						type="button"
						size="sm"
						variant={zoom === option.value ? "default" : "secondary"}
						onClick={() => onZoom(option.value)}
						aria-pressed={zoom === option.value}
					>
						{option.label}
					</Button>
				))}
			</fieldset>
			<fieldset className="segmented" aria-label="Paper size">
				{(["letter", "a4"] as const).map((size) => (
					<Button
						key={size}
						type="button"
						size="sm"
						variant={paperSize === size ? "default" : "secondary"}
						onClick={() => onPaperSize(size)}
						aria-pressed={paperSize === size}
					>
						{paperSizeLabel(size)}
					</Button>
				))}
			</fieldset>
		</>
	);
}

export function FitReport({
	document,
	design,
	result,
	onTighten,
	onJump,
}: {
	document: ResumeDocument;
	design: ResumeDesign;
	result: PaginateResult;
	onTighten?: (leading: ResumeDesign["typography"]["leading"]) => void;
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
	const tighter = nextTighterLeading(design.typography.leading);
	const showFixes =
		result.fit.status === "spills" || result.fit.status === "stranded";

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
					{tighter && onTighten ? (
						<Button
							type="button"
							size="sm"
							variant="secondary"
							onClick={() => onTighten(tighter)}
						>
							Tighten leading
						</Button>
					) : null}
				</div>
			) : null}
		</div>
	);
}
