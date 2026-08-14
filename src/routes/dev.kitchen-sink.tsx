import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Field, NativeSelect } from "#/components/field";
import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { EmptyState } from "#/components/ui/empty-state";
import { Input } from "#/components/ui/input";
import { MonthField } from "#/components/ui/month-field";
import { Panel } from "#/components/ui/panel";
import { type SaveState, SaveStatus } from "#/components/ui/save-status";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { StatusChip } from "#/components/ui/status-chip";
import { Textarea } from "#/components/ui/textarea";
import { useToast } from "#/components/ui/toast";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";

export const Route = createFileRoute("/dev/kitchen-sink")({
	component: KitchenSinkRoute,
});

function KitchenSinkRoute() {
	if (!import.meta.env.DEV) return null;
	return <KitchenSinkPage />;
}

function KitchenSinkPage() {
	const { toast } = useToast();
	const undoableDelete = useUndoableDelete();
	const [items, setItems] = useState(["Staff engineer, Acme"]);
	const [startDate, setStartDate] = useState<string | null>("2022-01");
	const [endDate, setEndDate] = useState<string | null>(null);

	return (
		<main className="page-wrap py-10">
			<p className="text-[12px] text-[var(--ink-3)]">
				Dev only · /dev/kitchen-sink
			</p>
			<h1 className="mt-2 text-[32px] leading-[1.05] font-semibold tracking-[-0.038em] text-[var(--ink)]">
				Primitives
			</h1>
			<p className="mt-3 max-w-[52ch] text-[14px] leading-[1.6] text-[var(--ink-2)]">
				Every phase-02 control in every state. The columns below stamp{" "}
				<code>data-theme</code> so both palettes can be checked without leaving
				the page. Tab through to inspect the focus ring.
			</p>

			<section className="mt-10">
				<h2 className="text-[16px] leading-[1.4] font-semibold tracking-[-0.014em]">
					Interactive
				</h2>
				<div className="mt-4 flex flex-wrap gap-2">
					<Button
						size="sm"
						onClick={() => toast({ tone: "ok", title: "Draft compiled" })}
					>
						Toast ok
					</Button>
					<Button
						size="sm"
						variant="secondary"
						onClick={() =>
							toast({ tone: "warn", title: "Three required gaps remain" })
						}
					>
						Toast warn
					</Button>
					<Button
						size="sm"
						variant="destructive"
						onClick={() =>
							toast({ tone: "bad", title: "Export failed — try again" })
						}
					>
						Toast bad
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => {
							toast({
								tone: "ok",
								title: "Role deleted",
								action: {
									label: "Undo",
									onClick: () => toast({ tone: "ok", title: "Undo fired" }),
								},
							});
						}}
					>
						Toast with Undo
					</Button>
				</div>
				<p className="mt-3 text-[12px] text-[var(--ink-3)]">
					Fire four toasts to confirm the stack caps at 3. Hover or focus a
					toast to pause dismissal.
				</p>

				<div className="mt-6 max-w-md">
					<p className="field-label">Undoable delete</p>
					{items.length === 0 ? (
						<p className="text-[13px] text-[var(--ink-2)]">
							Nothing here. Undo the last delete to restore it.
						</p>
					) : (
						<ul className="m-0 grid gap-2 p-0">
							{items.map((item) => (
								<li
									key={item}
									className="flex items-center justify-between gap-3 text-[13px]"
								>
									<span>{item}</span>
									<Button
										size="sm"
										variant="ghost"
										onClick={() => {
											void undoableDelete({
												title: "Role deleted",
												onDelete: () => {
													setItems((current) =>
														current.filter((entry) => entry !== item),
													);
												},
												restore: () => {
													setItems((current) =>
														current.includes(item)
															? current
															: [...current, item],
													);
												},
											});
										}}
									>
										Delete
									</Button>
								</li>
							))}
						</ul>
					)}
				</div>

				<div className="mt-6 max-w-xs">
					<Field label="Template" help="Radix select, page theme.">
						<Select defaultValue="serif">
							<SelectTrigger className="w-full">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="serif">Serif</SelectItem>
								<SelectItem value="sans">Sans</SelectItem>
							</SelectContent>
						</Select>
					</Field>
				</div>

				<div className="mt-6 grid gap-4 sm:grid-cols-2">
					<Field label="Start" help="Emitted as YYYY-MM.">
						<MonthField value={startDate} onChange={setStartDate} />
						<p className="m-0 font-mono text-[12px] text-[var(--ink-3)]">
							{startDate ?? "null"}
						</p>
					</Field>
					<Field label="End" help="Present emits null.">
						<MonthField value={endDate} onChange={setEndDate} allowPresent />
						<p className="m-0 font-mono text-[12px] text-[var(--ink-3)]">
							{endDate ?? "null"}
						</p>
					</Field>
				</div>
			</section>

			<div className="mt-12 grid gap-8 lg:grid-cols-2">
				<ThemeColumn theme="dark" />
				<ThemeColumn theme="light" />
			</div>
		</main>
	);
}

function ThemeColumn({ theme }: { theme: "dark" | "light" }) {
	const [saveState, setSaveState] = useState<SaveState>("saved");

	return (
		<section
			data-theme={theme}
			className="rounded-[10px] border border-[var(--hairline)] bg-[var(--ground)] p-6 text-[var(--ink)]"
		>
			<p className="text-[11px] font-medium tracking-[0.12em] text-[var(--ink-3)] uppercase">
				{theme}
			</p>

			<div className="mt-6 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Buttons</p>
				<div className="flex flex-wrap gap-2">
					<Button>Compile draft</Button>
					<Button variant="secondary">Import a resume</Button>
					<Button variant="ghost">Cancel</Button>
					<Button variant="destructive">Delete role</Button>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button size="sm">Small</Button>
					<Button size="md">Medium</Button>
					<Button size="icon" aria-label="Icon button">
						✕
					</Button>
					<Button
						className="[outline:2px_solid_var(--brand)] [outline-offset:2px]"
						variant="secondary"
					>
						Focus ring
					</Button>
					<Button disabled>Disabled</Button>
				</div>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Fields</p>
				<Field label="Employer">
					<Input defaultValue="Acme Corp" />
				</Field>
				<Field label="Headline" help="Shown under your name on the page.">
					<Input defaultValue="Senior Software Engineer" />
				</Field>
				<Field
					label="Start"
					error="Add a month — parsers need it to work out tenure. Try 2022-01."
				>
					<Input defaultValue="2022" aria-invalid />
				</Field>
				<Field label="Summary">
					<Textarea defaultValue="Shipped the billing rewrite." />
				</Field>
				<NativeSelect
					label="Template"
					name={`${theme}-template`}
					defaultValue="serif"
				>
					<option value="serif">Serif</option>
					<option value="sans">Sans</option>
				</NativeSelect>
				<Field label="Disabled">
					<Input defaultValue="Read only" disabled />
				</Field>
				<Field label="Dates">
					<MonthField defaultValue="2022-01" allowPresent />
				</Field>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Panel</p>
				<Panel className="p-4">
					<p className="m-0 text-[14px]">Default panel</p>
					<p className="mt-1 mb-0 text-[12px] text-[var(--ink-3)]">
						Elevation 0, 1px hairline, radius 10.
					</p>
				</Panel>
				<Panel selected className="p-4">
					<p className="m-0 text-[14px]">Selected panel</p>
					<p className="mt-1 mb-0 text-[12px] text-[var(--ink-3)]">
						Brand border and wash ring — never a left rail.
					</p>
				</Panel>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Status chips</p>
				<div className="flex flex-wrap gap-2">
					<StatusChip status="ok">Confirmed</StatusChip>
					<StatusChip status="warn">Needs review</StatusChip>
					<StatusChip status="bad">Gap</StatusChip>
					<StatusChip status="brand">Imported</StatusChip>
					<StatusChip status="neutral">Draft</StatusChip>
				</div>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Alerts</p>
				<Alert
					tone="error"
					title="That edit added a number the bank can't support"
				>
					“cut latency by 40%” cites a fact that records no metric. Add the
					metric to the fact, or drop the figure from the line.
				</Alert>
				<Alert tone="warning" title="Three required gaps remain">
					The posting asks for a security clearance you have not confirmed.
				</Alert>
				<Alert tone="success" title="ATS read clean">
					Every date parsed and every section was found.
				</Alert>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Empty state</p>
				<EmptyState
					title="No applications yet"
					body="Paste a job posting and Vitae will read the requirements, then build a brief from facts you've already confirmed."
					actions={
						<>
							<Button>Paste a posting</Button>
							<Button variant="ghost">See an example</Button>
						</>
					}
				/>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-[12px] text-[var(--ink-3)]">Save status</p>
				<div className="flex flex-wrap items-center gap-4">
					<SaveStatus state="idle" />
					<SaveStatus state="saving" />
					<SaveStatus state="saved" />
					<SaveStatus state="error" onRetry={() => setSaveState("saving")} />
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<p className="m-0 text-[12px] text-[var(--ink-3)]">Live</p>
					<SaveStatus state={saveState} onRetry={() => setSaveState("saved")} />
					<Button
						size="sm"
						variant="ghost"
						onClick={() => setSaveState("idle")}
					>
						Idle
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => setSaveState("saving")}
					>
						Saving
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => setSaveState("saved")}
					>
						Saved
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => setSaveState("error")}
					>
						Error
					</Button>
				</div>
			</div>
		</section>
	);
}
