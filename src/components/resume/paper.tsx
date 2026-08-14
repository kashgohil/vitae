import { useEffect, useRef, useState } from "react";

import { cn } from "#/lib/utils";
import type { ResumeDesign, ResumeDocument } from "#/shared";
import {
	BUNDLED_METRICS,
	baselineLineHeight,
	cssFontStack,
	facePair,
} from "#/shared/metrics";
import {
	type Block,
	PAGE_GEOMETRY,
	type PaginateResult,
	paginate,
} from "#/shared/paginate";
import { paperSizeLabel } from "#/shared/paper-size";

export type PaperZoom = "fit" | 1 | 1.5;

/** Docked Fit width from the workspace layout (type lands around 6px). */
/* The preview is the product, so a fitted page is meant to be read, not
   glanced at. Wide enough for that and for the toolbar to lay out in one row. */
export const FIT_PREVIEW_WIDTH = 520;

export function paperPreviewWidth(
	zoom: PaperZoom,
	paperSize: ResumeDesign["paperSize"],
): number {
	if (zoom === "fit") return FIT_PREVIEW_WIDTH;
	return PAGE_GEOMETRY[paperSize].width * zoom;
}

export function paginateDocument(
	document: ResumeDocument,
	design: ResumeDesign,
): PaginateResult {
	return paginate({ ...document, design }, design, BUNDLED_METRICS);
}

export function ResumePaper({
	document,
	design,
	zoom,
	culprits = [],
	focusedSourceId,
	fill = false,
	compiling = false,
}: {
	document: ResumeDocument | null;
	design: ResumeDesign;
	zoom: PaperZoom;
	culprits?: string[];
	focusedSourceId?: string | null;
	fill?: boolean;
	compiling?: boolean;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);

	useEffect(() => {
		if (!fill) return;
		const el = frame.current;
		if (!el) return;
		const host =
			el.closest(".profile-preview, .application-preview") ??
			el.parentElement ??
			el;
		const measure = () => setWidth(host.clientWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(host);
		return () => observer.disconnect();
	}, [fill]);

	if (!document) {
		return (
			<div
				className="paper-empty text-[14px] text-[var(--ink-2)]"
				style={{ width: fill ? undefined : FIT_PREVIEW_WIDTH }}
			>
				Save contact details to see the page.
			</div>
		);
	}

	const result = paginateDocument(document, design);
	const geom = PAGE_GEOMETRY[design.paperSize];
	const pad = 8;
	const fitTarget =
		fill && width > 0 ? width : paperPreviewWidth("fit", design.paperSize);
	const fitScale = Math.min((fitTarget - pad) / geom.width, 1);
	const scale = zoom === "fit" ? Math.max(0.15, fitScale) : zoom;
	const stackWidth = geom.width * scale;

	return (
		<div
			ref={frame}
			className={cn("paper-stack", compiling && "paper-compiling")}
			aria-busy={compiling || undefined}
			style={{ width: fill && zoom === "fit" ? "100%" : stackWidth }}
		>
			{result.pages.map((page, index) => (
				<div key={page.index}>
					{index > 0 ? (
						<div className="paper-break">Page {index} ends</div>
					) : null}
					<div
						className="paper-frame"
						style={{
							width: geom.width * scale,
							height: geom.height * scale,
						}}
					>
						<div
							className="paper-sheet"
							style={{
								width: geom.width,
								height: geom.height,
								transform: `scale(${scale})`,
							}}
						>
							<PaperBlocks
								blocks={page.blocks}
								culprits={culprits}
								focusedSourceId={focusedSourceId}
							/>
						</div>
						<p className="paper-folio tabular-nums">
							{page.index + 1} / {result.pages.length}
						</p>
						<p className="paper-size-tag">{paperSizeLabel(design.paperSize)}</p>
					</div>
				</div>
			))}
		</div>
	);
}

export function PaperBlocks({
	blocks,
	culprits = [],
	focusedSourceId,
}: {
	blocks: Block[];
	culprits?: string[];
	focusedSourceId?: string | null;
}) {
	return (
		<>
			{blocks.map((block) => (
				<PaperBlock
					key={`${block.page}-${block.kind}-${block.x}-${block.y}-${block.text ?? ""}`}
					block={block}
					warn={Boolean(block.sourceId && culprits.includes(block.sourceId))}
					focused={
						Boolean(block.sourceId) && block.sourceId === focusedSourceId
					}
				/>
			))}
		</>
	);
}

function PaperBlock({
	block,
	warn,
	focused,
}: {
	block: Block;
	warn: boolean;
	focused: boolean;
}) {
	if (block.kind === "rect") {
		return (
			<div
				className="paper-band"
				style={{
					left: block.x,
					top: block.y,
					width: block.width,
					height: block.height,
				}}
			/>
		);
	}
	if (block.kind === "rule") {
		return (
			<div
				className="paper-rule"
				style={{
					left: block.x,
					top: block.y,
					width: block.width,
					height: block.height || 0.6,
				}}
			/>
		);
	}
	const pair = facePair(BUNDLED_METRICS, block.face);
	const metrics = block.weight === 600 ? pair.bold : pair.regular;
	return (
		<p
			id={block.sourceId ? `paper-${block.sourceId}` : undefined}
			className={cn(
				"paper-run",
				block.color === "mute" && "paper-run-mute",
				warn && "paper-run-warn",
				focused && "paper-run-focus",
			)}
			style={{
				left: block.x,
				top: block.y,
				width: block.width,
				height: block.height,
				fontFamily: cssFontStack(block.face),
				fontSize: block.sizePt,
				fontWeight: block.weight,
				lineHeight: `${baselineLineHeight(metrics, block.sizePt)}px`,
			}}
		>
			{block.text}
		</p>
	);
}
