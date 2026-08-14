import { useEffect, useState } from "react";

import { StatusChip } from "#/components/application/status-chip";
import { TemplateThumb } from "#/components/resume/template-thumb";
import { TypefacePanel } from "#/components/resume/typeface-panel";
import { Button } from "#/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { cn } from "#/lib/utils";
import type {
	ParseHealth,
	ResumeDesign,
	ResumeDocument,
	SectionId,
	TemplateId,
} from "#/shared";
import { FACE_LABEL } from "#/shared/faces";
import { formatFitMessage, type PaginateResult } from "#/shared/paginate";
import { DEFAULT_SECTIONS } from "#/shared/schema/design";
import {
	applyTemplate,
	SECTION_LABEL,
	TEMPLATE_LABEL,
	TEMPLATE_ORDER,
	TEMPLATE_REGISTRY,
} from "#/shared/templates";

export function DesignPopover({
	document,
	design,
	result,
	onChange,
	scope,
	profileDesign,
	applicationOverrides,
	ats,
}: {
	document: ResumeDocument;
	design: ResumeDesign;
	result: PaginateResult;
	onChange: (next: ResumeDesign) => void;
	scope: "profile" | "application";
	profileDesign: ResumeDesign;
	applicationOverrides?: boolean;
	ats?: ParseHealth | null;
}) {
	const [open, setOpen] = useState(false);
	const [panel, setPanel] = useState<"design" | "typeface">("design");

	useEffect(() => {
		function onKey(event: KeyboardEvent) {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setOpen((current) => !current);
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	const spec = TEMPLATE_REGISTRY[design.template];
	const visible = design.sections;
	const hidden = DEFAULT_SECTIONS.filter((id) => !visible.includes(id));

	function setTemplate(template: TemplateId) {
		onChange(applyTemplate(design, template));
	}

	function move(id: SectionId, dir: -1 | 1) {
		const index = visible.indexOf(id);
		const nextIndex = index + dir;
		if (index < 0 || nextIndex < 0 || nextIndex >= visible.length) return;
		const next = [...visible];
		const [item] = next.splice(index, 1);
		if (!item) return;
		next.splice(nextIndex, 0, item);
		onChange({ ...design, sections: next });
	}

	function hide(id: SectionId) {
		onChange({ ...design, sections: visible.filter((item) => item !== id) });
	}

	function show(id: SectionId) {
		onChange({ ...design, sections: [...visible, id] });
	}

	function onDrop(target: SectionId, from: string) {
		if (!DEFAULT_SECTIONS.includes(from as SectionId)) return;
		const source = from as SectionId;
		if (source === target) return;
		const without = visible.filter((id) => id !== source);
		const at = without.indexOf(target);
		if (at < 0) return;
		const next = [...without];
		next.splice(at, 0, source);
		onChange({ ...design, sections: next });
	}

	const profileName = TEMPLATE_LABEL[profileDesign.template];

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) setPanel("design");
			}}
		>
			<PopoverTrigger asChild>
				<Button type="button" size="sm" variant="secondary">
					Design
					<span className="text-[12px] text-[var(--ink-3)]">⌘K</span>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="start"
				className="max-h-[min(36rem,80vh)] w-[26rem] overflow-y-auto p-3"
			>
				{panel === "typeface" ? (
					<div className="grid gap-3">
						<Button
							type="button"
							size="sm"
							variant="ghost"
							className="justify-start px-0"
							onClick={() => setPanel("design")}
						>
							← Typeface
						</Button>
						<TypefacePanel
							design={design}
							result={result}
							ats={ats ?? null}
							onChange={onChange}
						/>
					</div>
				) : (
					<div className="grid gap-4">
						<section className="grid gap-2">
							<p className="m-0 text-[12px] text-[var(--ink-2)]">Template</p>
							<div className="grid grid-cols-4 gap-1.5">
								{TEMPLATE_ORDER.map((id) => {
									const item = TEMPLATE_REGISTRY[id];
									const selected = design.template === id;
									return (
										<button
											key={id}
											type="button"
											className={cn(
												"grid justify-items-center gap-1 rounded-[7px] border border-[var(--hairline)] bg-[var(--surface)] p-1.5 text-[11px] text-[var(--ink-2)]",
												selected &&
													"border-transparent bg-[var(--brand-wash)] text-[var(--ink)] ring-1 ring-[var(--brand)]",
											)}
											aria-pressed={selected}
											onClick={() => setTemplate(id)}
										>
											<TemplateThumb template={id} document={document} />
											<span className="text-center leading-tight">
												{TEMPLATE_LABEL[id]}
											</span>
											{item.atsRisk === "risk" ? (
												<StatusChip tone="bad">risk</StatusChip>
											) : null}
										</button>
									);
								})}
							</div>
						</section>

						<section className="grid gap-2">
							<p className="m-0 text-[12px] text-[var(--ink-2)]">Typeface</p>
							<Button
								type="button"
								size="sm"
								variant="secondary"
								className="justify-between"
								onClick={() => setPanel("typeface")}
							>
								<span>{FACE_LABEL[design.typography.face]}</span>
								<span className="text-[12px] text-[var(--ink-3)]">
									{design.typography.sizePt} pt
								</span>
							</Button>
						</section>

						<section className="grid gap-2">
							<p className="m-0 text-[12px] text-[var(--ink-2)]">
								Section order
							</p>
							<ul className="m-0 grid list-none gap-1 p-0">
								{visible.map((id, index) => (
									<li
										key={id}
										className="flex items-center gap-1 rounded-[7px] bg-[var(--surface-2)] px-1 py-0.5"
										draggable
										onDragStart={(event) => {
											event.dataTransfer.setData("text/plain", id);
											event.dataTransfer.effectAllowed = "move";
										}}
										onDragOver={(event) => event.preventDefault()}
										onDrop={(event) => {
											event.preventDefault();
											onDrop(id, event.dataTransfer.getData("text/plain"));
										}}
									>
										<span
											className="px-1 text-[12px] text-[var(--ink-4)]"
											aria-hidden
										>
											≡
										</span>
										<span className="flex-1 text-[13px]">
											{SECTION_LABEL[id]}
										</span>
										<Button
											type="button"
											size="icon-xs"
											variant="ghost"
											aria-label={`Move ${SECTION_LABEL[id]} up`}
											disabled={index === 0}
											onClick={() => move(id, -1)}
										>
											↑
										</Button>
										<Button
											type="button"
											size="icon-xs"
											variant="ghost"
											aria-label={`Move ${SECTION_LABEL[id]} down`}
											disabled={index === visible.length - 1}
											onClick={() => move(id, 1)}
										>
											↓
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											onClick={() => hide(id)}
										>
											Hide
										</Button>
									</li>
								))}
							</ul>
							{hidden.length > 0 ? (
								<ul className="m-0 grid list-none gap-1 p-0">
									{hidden.map((id) => (
										<li
											key={id}
											className="flex items-center justify-between text-[13px] text-[var(--ink-2)]"
										>
											<span>Hidden: {SECTION_LABEL[id]}</span>
											<Button
												type="button"
												size="sm"
												variant="ghost"
												onClick={() => show(id)}
											>
												Show
											</Button>
										</li>
									))}
								</ul>
							) : null}
						</section>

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

						<p className="m-0 text-[12px] text-[var(--ink-2)]">
							{scope === "profile"
								? `This is the profile default (${profileName}).`
								: applicationOverrides
									? `Profile default is ${profileName} — this application overrides it.`
									: `Profile default is ${profileName} — this application uses it.`}
						</p>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

export function AtsChip({
	report,
	template,
}: {
	report: ParseHealth | null;
	template: TemplateId;
}) {
	if (!report) return null;
	const risk = TEMPLATE_REGISTRY[template].atsRisk === "risk";
	return (
		<div className="grid gap-2">
			<StatusChip tone={report.ok ? "ok" : "bad"}>
				{report.ok ? "ATS check passed" : "ATS check found gaps"}
			</StatusChip>
			{risk ? <ExtractedRecord report={report} /> : null}
		</div>
	);
}

function ExtractedRecord({ report }: { report: ParseHealth }) {
	const rows: Array<[string, string]> = [
		["Name", report.extracted.name ?? "—"],
		["Email", report.extracted.email ?? "—"],
		["Titles", report.extracted.titles.join(", ") || "—"],
		["Employers", report.extracted.employers.join(", ") || "—"],
		["Dates", report.extracted.dates.join(", ") || "—"],
		["Skills", report.extracted.skills.join(", ") || "—"],
	];
	return (
		<dl className="grid gap-1.5 rounded-[7px] border border-[var(--hairline)] bg-[var(--surface)] p-2">
			{rows.map(([label, value]) => (
				<div key={label} className="grid gap-0.5">
					<dt className="text-[12px] text-[var(--ink-2)]">{label}</dt>
					<dd className="m-0 text-[13px] text-[var(--ink)]">{value}</dd>
				</div>
			))}
			{report.issues.length > 0 ? (
				<div className="grid gap-1">
					{report.issues.map((issue) => (
						<p key={issue} className="m-0 text-[12px] text-[var(--bad)]">
							{issue}
						</p>
					))}
				</div>
			) : null}
		</dl>
	);
}
