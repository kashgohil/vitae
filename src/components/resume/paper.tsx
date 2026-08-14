import type { CSSProperties } from "react";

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

/** Breathing room between the page and the edge of its column. */
const PAGE_GUTTER = 16;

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
	compiling = false,
}: {
	document: ResumeDocument | null;
	design: ResumeDesign;
	zoom: PaperZoom;
	culprits?: string[];
	focusedSourceId?: string | null;
	compiling?: boolean;
}) {
	if (!document) {
		return (
			<div className="paper-empty text-[14px] text-[var(--ink-2)]">
				Save contact details to see the page.
			</div>
		);
	}

	const result = paginateDocument(document, design);
	const geom = PAGE_GEOMETRY[design.paperSize];

	/*
	 * Fit fills the column -- a page floating in the middle of a half-width
	 * preview is wasted space, not restraint.
	 *
	 * The scale is a container query, not a measurement: --paper-scale divides
	 * the column's own width by the page width, so there is no ResizeObserver,
	 * no re-render on resize, and no first paint at the wrong size before an
	 * effect corrects it. A fixed zoom just overrides the same variable.
	 */
	/* Divided by a length, not a number: length / length is what yields the
	   plain number scale() needs. Dividing by 612 would give back a length. */
	const scaleVar =
		zoom === "fit"
			? `calc((100cqw - ${PAGE_GUTTER}px) / ${geom.width}px)`
			: String(zoom);

	return (
		<div
			className="paper-area"
			style={
				{
					"--paper-scale": scaleVar,
					"--page-w": `${geom.width}px`,
					"--page-h": `${geom.height}px`,
				} as CSSProperties
			}
		>
			<div
				className={cn("paper-stack", compiling && "paper-compiling")}
				aria-busy={compiling || undefined}
			>
				{result.pages.map((page, index) => (
					<div key={page.index}>
						{index > 0 ? (
							<div className="paper-break">Page {index} ends</div>
						) : null}
						<div className="paper-frame">
							<div className="paper-sheet">
								<PaperBlocks
									blocks={page.blocks}
									culprits={culprits}
									focusedSourceId={focusedSourceId}
								/>
							</div>
							<p className="paper-folio tabular-nums">
								{page.index + 1} / {result.pages.length}
							</p>
							<p className="paper-size-tag">
								{paperSizeLabel(design.paperSize)}
							</p>
						</div>
					</div>
				))}
			</div>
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
