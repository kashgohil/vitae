import { useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { Button } from "#/components/ui/button";
import { Slider } from "#/components/ui/slider";
import { cn } from "#/lib/utils";
import type { ParseHealth, ResumeDesign, ResumeFace } from "#/shared";
import {
	docxConsequence,
	docxFallbackFace,
	FACE_LABEL,
	FACE_ORDER,
	FACE_REGISTRY,
	FACE_TIER_COPY,
	FACE_TIER_ORDER,
	isEditorialFace,
} from "#/shared/faces";
import { formatFitMessage, type PaginateResult } from "#/shared/paginate";
import {
	applyFace,
	sizeClampNote,
	TEMPLATE_REGISTRY,
	typographySizeRange,
} from "#/shared/templates";

const LEADING = [
	{ id: "tight" as const, label: "Tight" },
	{ id: "normal" as const, label: "Normal" },
	{ id: "open" as const, label: "Open" },
];

const HEADING_CASE = [
	{ id: "caps" as const, label: "Caps", sample: "EXPERIENCE" },
	{ id: "title" as const, label: "Title", sample: "Experience" },
];

export function TypefacePanel({
	design,
	result,
	ats,
	onChange,
}: {
	design: ResumeDesign;
	result: PaginateResult;
	ats: ParseHealth | null;
	onChange: (next: ResumeDesign) => void;
}) {
	const spec = TEMPLATE_REGISTRY[design.template];
	const face = FACE_REGISTRY[design.typography.face];
	const range = typographySizeRange(design.template, design.typography.face);
	const applied = design.typography.sizePt;
	const [requestedSize, setRequestedSize] = useState<number | null>(null);
	const clampNote =
		requestedSize === null
			? null
			: sizeClampNote(
					requestedSize,
					applied,
					design.template,
					design.typography.face,
				);
	const fallback = docxFallbackFace(design.typography.face);
	const flattened = Boolean(design.typography.docxFallback);

	function setFace(next: ResumeFace) {
		setRequestedSize(design.typography.sizePt);
		onChange(applyFace(design, next));
	}

	function setSize(sizePt: number) {
		setRequestedSize(null);
		onChange({
			...design,
			typography: { ...design.typography, sizePt },
		});
	}

	function setLeading(leading: ResumeDesign["typography"]["leading"]) {
		onChange({
			...design,
			typography: { ...design.typography, leading },
		});
	}

	function setHeadingCase(
		headingCase: ResumeDesign["typography"]["headingCase"],
	) {
		onChange({
			...design,
			typography: { ...design.typography, headingCase },
		});
	}

	function flattenDocx() {
		if (!fallback) return;
		onChange({
			...design,
			typography: { ...design.typography, docxFallback: fallback },
		});
	}

	function keepEditorialInDocx() {
		onChange({
			...design,
			typography: { ...design.typography, docxFallback: undefined },
		});
	}

	const boundNote =
		face.sizeRange[0] > spec.sizeRange[0]
			? `${face.label}'s small x-height wants at least ${face.sizeRange[0]} pt.`
			: face.sizeRange[1] < spec.sizeRange[1]
				? `${face.label} is wide — stay at or under ${face.sizeRange[1]} pt.`
				: null;

	return (
		<div className="grid gap-4">
			{FACE_TIER_ORDER.map((tier) => {
				const faces = FACE_ORDER.filter(
					(id) => FACE_REGISTRY[id].tier === tier,
				);
				const copy = FACE_TIER_COPY[tier];
				return (
					<section key={tier} className="grid gap-2">
						<div className="grid gap-0.5">
							<p className="m-0 text-[12px] text-[var(--ink-2)]">
								{copy.title}
							</p>
							<p className="m-0 text-[12px] text-[var(--ink-3)]">
								{copy.blurb}
							</p>
						</div>
						<div className="grid grid-cols-2 gap-1.5">
							{faces.map((id) => {
								const item = FACE_REGISTRY[id];
								const selected = design.typography.face === id;
								return (
									<button
										key={id}
										type="button"
										aria-pressed={selected}
										className={cn(
											"grid gap-1 rounded-[7px] border border-[var(--hairline)] bg-[var(--surface)] px-2 py-1.5 text-left",
											selected &&
												"border-transparent bg-[var(--brand-wash)] ring-1 ring-[var(--brand)]",
										)}
										onClick={() => setFace(id)}
									>
										<span className="text-[11px] text-[var(--ink-2)]">
											{item.label}
											{item.substitute ? (
												<span className="text-[var(--ink-3)]">
													{" "}
													· {item.substitute}
												</span>
											) : null}
										</span>
										<span
											className="text-[16px] leading-none text-[var(--ink)]"
											style={{
												fontFamily: item.cssFamily,
												fontVariantLigatures: "none",
											}}
										>
											RÉsumé
										</span>
									</button>
								);
							})}
						</div>
					</section>
				);
			})}

			<section className="grid gap-2">
				<div className="flex items-baseline justify-between gap-2">
					<p className="m-0 text-[12px] text-[var(--ink-2)]">Body size</p>
					<p className="m-0 text-[12px] tabular-nums text-[var(--ink)]">
						{applied} pt
					</p>
				</div>
				<Slider
					min={range[0]}
					max={range[1]}
					step={0.5}
					value={[applied]}
					onValueChange={(values) => {
						const next = values[0];
						if (typeof next === "number") setSize(next);
					}}
					aria-label="Body size in points"
				/>
				<p className="m-0 text-[12px] text-[var(--ink-3)]">
					{range[0]}–{range[1]} pt for {face.label} on this template.
				</p>
				{boundNote ? (
					<p className="m-0 text-[12px] text-[var(--ink-2)]">{boundNote}</p>
				) : null}
				{clampNote ? (
					<p className="m-0 text-[12px] text-[var(--ink-2)]">{clampNote}</p>
				) : null}
			</section>

			<section className="grid gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-2)]">Line spacing</p>
				<div className="flex flex-wrap gap-1">
					{LEADING.map((item) => (
						<Button
							key={item.id}
							type="button"
							size="sm"
							variant={
								design.typography.leading === item.id ? "default" : "secondary"
							}
							aria-pressed={design.typography.leading === item.id}
							onClick={() => setLeading(item.id)}
						>
							{item.label}
						</Button>
					))}
				</div>
				<StatusChip
					tone={
						result.fit.status === "fits"
							? "ok"
							: result.fit.status === "tight"
								? "warn"
								: "bad"
					}
				>
					{formatFitMessage(result, spec.maxPages)}
				</StatusChip>
			</section>

			<section className="grid gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-2)]">Heading case</p>
				<div className="flex flex-wrap gap-1">
					{HEADING_CASE.map((item) => (
						<Button
							key={item.id}
							type="button"
							size="sm"
							variant={
								design.typography.headingCase === item.id
									? "default"
									: "secondary"
							}
							aria-pressed={design.typography.headingCase === item.id}
							onClick={() => setHeadingCase(item.id)}
						>
							{item.label}
						</Button>
					))}
				</div>
				<p
					className="m-0 text-[13px] text-[var(--ink)]"
					style={{
						fontFamily: face.cssFamily,
						fontVariantLigatures: "none",
					}}
				>
					{design.typography.headingCase === "caps"
						? "EXPERIENCE"
						: "Experience"}
				</p>
			</section>

			<section className="grid gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-2)]">Word file</p>
				<p className="m-0 text-[12px] text-[var(--ink-2)]">
					{docxConsequence(design.typography)}
				</p>
				{isEditorialFace(design.typography.face) && fallback ? (
					flattened ? (
						<Button
							type="button"
							size="sm"
							variant="secondary"
							onClick={keepEditorialInDocx}
						>
							Name {face.label} in the Word file
						</Button>
					) : (
						<Button
							type="button"
							size="sm"
							variant="secondary"
							onClick={flattenDocx}
						>
							Use {FACE_LABEL[fallback]} in the Word file only
						</Button>
					)
				) : null}
			</section>

			<section className="grid gap-2">
				<p className="m-0 text-[12px] text-[var(--ink-2)]">ATS check</p>
				{ats ? (
					<StatusChip tone={ats.ok ? "ok" : "bad"}>
						{ats.ok
							? "ATS check passed"
							: (ats.issues[0] ?? "ATS check found gaps")}
					</StatusChip>
				) : (
					<p className="m-0 text-[12px] text-[var(--ink-3)]">
						Checking the exported PDF…
					</p>
				)}
			</section>
		</div>
	);
}
