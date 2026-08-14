import { createFileRoute } from "@tanstack/react-router";
import {
	AlertCircleIcon,
	CheckCircle2Icon,
	FileTextIcon,
	TriangleAlertIcon,
	XIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field, NativeSelect } from "#/components/field";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { Textarea } from "#/components/ui/textarea";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";

export const Route = createFileRoute("/dev/kitchen-sink")({
	component: KitchenSinkRoute,
});

function KitchenSinkRoute() {
	if (!import.meta.env.DEV) return null;
	return <KitchenSinkPage />;
}

function KitchenSinkPage() {
	const undoableDelete = useUndoableDelete();
	const [items, setItems] = useState(["Staff engineer, Acme"]);
	const [month, setMonth] = useState("01");
	const [year, setYear] = useState("2022");
	const [present, setPresent] = useState(false);

	return (
		<main className="page-wrap py-10">
			<p className="text-muted-foreground text-xs">
				Dev only · /dev/kitchen-sink
			</p>
			<h1 className="mt-2 text-3xl font-semibold tracking-tight">
				shadcn primitives
			</h1>
			<p className="text-muted-foreground mt-3 max-w-[52ch] text-sm leading-relaxed">
				Official shadcn/ui components, themed by the phase-01 tokens. The
				columns stamp <code>data-theme</code> so both palettes can be checked
				without leaving the page.
			</p>

			<section className="mt-10">
				<h2 className="text-base font-semibold">Interactive</h2>
				<div className="mt-4 flex flex-wrap gap-2">
					<Button size="sm" onClick={() => toast.success("Draft compiled")}>
						Toast success
					</Button>
					<Button
						size="sm"
						variant="secondary"
						onClick={() => toast.warning("Three required gaps remain")}
					>
						Toast warning
					</Button>
					<Button
						size="sm"
						variant="destructive"
						onClick={() => toast.error("Export failed — try again")}
					>
						Toast error
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => {
							toast.success("Role deleted", {
								action: {
									label: "Undo",
									onClick: () => toast.success("Undo fired"),
								},
							});
						}}
					>
						Toast with Undo
					</Button>
				</div>

				<div className="mt-6 max-w-md">
					<p className="mb-2 text-sm font-medium">Undoable delete</p>
					{items.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							Nothing here. Undo the last delete to restore it.
						</p>
					) : (
						<ul className="m-0 grid gap-2 p-0">
							{items.map((item) => (
								<li
									key={item}
									className="flex items-center justify-between gap-3 text-sm"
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
					<Field label="Template" help="shadcn Select.">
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

				<div className="mt-6 flex flex-wrap items-end gap-2">
					<Field label="Month">
						<Select value={month} onValueChange={setMonth} disabled={present}>
							<SelectTrigger className="w-40">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="01">January</SelectItem>
								<SelectItem value="06">June</SelectItem>
								<SelectItem value="12">December</SelectItem>
							</SelectContent>
						</Select>
					</Field>
					<Field label="Year">
						<Select value={year} onValueChange={setYear} disabled={present}>
							<SelectTrigger className="w-28">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="2024">2024</SelectItem>
								<SelectItem value="2022">2022</SelectItem>
								<SelectItem value="2020">2020</SelectItem>
							</SelectContent>
						</Select>
					</Field>
					<div className="mb-2 flex items-center gap-2 text-sm">
						<Checkbox
							checked={present}
							onCheckedChange={(checked) => setPresent(checked === true)}
							aria-label="Present"
						/>
						<span>Present</span>
					</div>
					<p className="text-muted-foreground font-mono text-xs">
						{present ? "null" : `${year}-${month}`}
					</p>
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
	const [saveState, setSaveState] = useState<
		"idle" | "saving" | "saved" | "error"
	>("saved");

	return (
		<section
			data-theme={theme}
			className="bg-background text-foreground rounded-xl border p-6"
		>
			<p className="text-muted-foreground text-[11px] font-medium tracking-[0.12em] uppercase">
				{theme}
			</p>

			<div className="mt-6 grid gap-3">
				<p className="text-muted-foreground text-xs">Buttons</p>
				<div className="flex flex-wrap gap-2">
					<Button>Compile draft</Button>
					<Button variant="secondary">Import a resume</Button>
					<Button variant="outline">Outline</Button>
					<Button variant="ghost">Cancel</Button>
					<Button variant="destructive">Delete role</Button>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button size="xs">XS</Button>
					<Button size="sm">Small</Button>
					<Button size="default">Default</Button>
					<Button size="lg">Large</Button>
					<Button size="icon" aria-label="Close">
						<XIcon />
					</Button>
					<Button disabled>Disabled</Button>
				</div>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Fields</p>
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
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Card</p>
				<Card>
					<CardHeader>
						<CardTitle>Default card</CardTitle>
						<CardDescription>Elevation from shadcn Card.</CardDescription>
					</CardHeader>
					<CardContent>Used wherever the plan said Panel.</CardContent>
				</Card>
				<Card className="ring-ring ring-2">
					<CardHeader>
						<CardTitle>Selected card</CardTitle>
						<CardDescription>ring-ring, never a left rail.</CardDescription>
					</CardHeader>
				</Card>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Badge</p>
				<div className="flex flex-wrap gap-2">
					<Badge>
						<CheckCircle2Icon />
						Confirmed
					</Badge>
					<Badge variant="outline">
						<TriangleAlertIcon />
						Needs review
					</Badge>
					<Badge variant="destructive">
						<AlertCircleIcon />
						Gap
					</Badge>
					<Badge variant="secondary">Imported</Badge>
					<Badge variant="ghost">Draft</Badge>
				</div>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Alert</p>
				<Alert variant="destructive">
					<AlertCircleIcon />
					<AlertTitle>
						That edit added a number the profile can't support
					</AlertTitle>
					<AlertDescription>
						“cut latency by 40%” cites a fact that records no metric. Add the
						metric to the fact, or drop the figure from the line.
					</AlertDescription>
				</Alert>
				<Alert>
					<TriangleAlertIcon />
					<AlertTitle>Three required gaps remain</AlertTitle>
					<AlertDescription>
						The posting asks for a security clearance you have not confirmed.
					</AlertDescription>
				</Alert>
				<Alert>
					<CheckCircle2Icon />
					<AlertTitle>ATS read clean</AlertTitle>
					<AlertDescription>
						Every date parsed and every section was found.
					</AlertDescription>
				</Alert>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Empty</p>
				<Empty className="border">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<FileTextIcon />
						</EmptyMedia>
						<EmptyTitle>No applications yet</EmptyTitle>
						<EmptyDescription>
							Paste a job posting and Vitae will read the requirements, then
							build a brief from facts you've already confirmed.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<div className="flex flex-wrap justify-center gap-2">
							<Button>Paste a posting</Button>
							<Button variant="ghost">See an example</Button>
						</div>
					</EmptyContent>
				</Empty>
			</div>

			<div className="mt-8 grid gap-3">
				<p className="text-muted-foreground text-xs">Save status</p>
				<div className="flex flex-wrap items-center gap-3">
					{saveState === "idle" ? (
						<span className="text-muted-foreground text-sm">Idle</span>
					) : null}
					{saveState === "saving" ? (
						<Badge variant="secondary">
							<Spinner />
							Saving…
						</Badge>
					) : null}
					{saveState === "saved" ? (
						<Badge>
							<CheckCircle2Icon />
							Saved
						</Badge>
					) : null}
					{saveState === "error" ? (
						<Button
							size="sm"
							variant="destructive"
							onClick={() => setSaveState("saved")}
						>
							Offline — retry
						</Button>
					) : null}
				</div>
				<div className="flex flex-wrap gap-2">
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
