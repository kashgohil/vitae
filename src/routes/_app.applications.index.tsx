import {
	createFileRoute,
	Link,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { formatUpdated } from "#/components/application/helpers";
import { StatusChip } from "#/components/application/status-chip";
import { AreaField } from "#/components/field";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";
import {
	createJobFn,
	deleteJobFn,
	listJobsFn,
	restoreJobFn,
} from "#/server/functions";

type JobRow = Awaited<ReturnType<typeof listJobsFn>>[number];

export const Route = createFileRoute("/_app/applications/")({
	loader: () => listJobsFn(),
	component: ApplicationsPage,
});

type ListGroup = {
	key: string;
	title: string;
	items: JobRow[];
};

function groupsOf(jobs: JobRow[]): ListGroup[] {
	return [
		{
			key: "draft",
			title: "Draft brief",
			items: jobs.filter((job) => !job.brief?.approvedAt),
		},
		{
			key: "approved",
			title: "Approved",
			items: jobs.filter((job) => job.brief?.approvedAt && !job.draftReady),
		},
		{
			key: "ready",
			title: "Ready to export",
			items: jobs.filter((job) => job.draftReady),
		},
	].filter((group) => group.items.length > 0);
}

function statusOf(job: JobRow) {
	if (job.draftReady) return { tone: "ok" as const, label: "Ready to export" };
	if (job.brief?.approvedAt)
		return { tone: "warn" as const, label: "Approved" };
	return { tone: "neutral" as const, label: "Draft brief" };
}

function ApplicationsPage() {
	const jobs = Route.useLoaderData();
	const createJob = useServerFn(createJobFn);
	const removeJob = useServerFn(deleteJobFn);
	const restoreJob = useServerFn(restoreJobFn);
	const undoableDelete = useUndoableDelete();
	const navigate = useNavigate();
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const groups = groupsOf(jobs);

	return (
		<main className="page-wrap py-10">
			<h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
				Applications
			</h1>
			<p className="mt-2 mb-8 max-w-xl text-[14px] text-[var(--ink-2)]">
				Paste a posting. Vitae extracts the requirements and writes a brief from
				facts you already attested. Missing skills stay gaps.
			</p>

			<section className="mb-10 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-5">
				<form
					className="field-grid"
					onSubmit={async (event) => {
						event.preventDefault();
						const rawJd = String(
							new FormData(event.currentTarget).get("rawJd") ?? "",
						);
						try {
							setBusy(true);
							setError(null);
							const job = await createJob({ data: { rawJd } });
							await navigate({
								to: "/applications/$applicationId",
								params: { applicationId: job.id },
							});
						} catch (cause) {
							setError(
								cause instanceof Error ? cause.message : "Could not analyze.",
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					<AreaField
						label="Job description"
						name="rawJd"
						placeholder="Paste the full posting…"
					/>
					<div className="flex flex-wrap items-center gap-2">
						<Button type="submit" disabled={busy}>
							{busy ? "Reading posting…" : "Analyze posting"}
						</Button>
					</div>
					{error ? (
						<Alert variant="destructive">
							<AlertTitle>Could not analyze the posting</AlertTitle>
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					) : null}
				</form>
			</section>

			{jobs.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No applications yet</EmptyTitle>
						<EmptyDescription>
							Paste a posting above to start one.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<div className="grid gap-8">
					{groups.map((group) => (
						<section key={group.key}>
							<h2 className="mb-3 text-[16px] leading-[1.4] font-semibold tracking-[-0.014em]">
								{group.title}
							</h2>
							<ul className="grid gap-3 p-0">
								{group.items.map((job) => {
									const status = statusOf(job);
									return (
										<li
											key={job.id}
											className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3"
										>
											<div className="min-w-0">
												<p className="m-0 font-medium">
													{job.title ?? "Untitled role"}
													{job.company ? (
														<span className="text-[var(--ink-2)]">
															{" "}
															· {job.company}
														</span>
													) : null}
												</p>
												<p className="mt-1 mb-0 text-[12px] text-[var(--ink-3)] tabular-nums">
													Updated {formatUpdated(job.updatedAt)}
												</p>
											</div>
											<div className="flex flex-wrap items-center gap-2">
												<StatusChip tone={status.tone}>
													{status.label}
												</StatusChip>
												<Button asChild size="sm" variant="secondary">
													<Link
														to="/applications/$applicationId"
														params={{ applicationId: job.id }}
													>
														Open
													</Link>
												</Button>
												<Button
													size="sm"
													variant="ghost"
													onClick={() => {
														void undoableDelete({
															title: "Application deleted",
															onDelete: async () => {
																await removeJob({
																	data: { id: job.id },
																});
																await router.invalidate();
															},
															restore: async () => {
																await restoreJob({
																	data: { id: job.id },
																});
																await router.invalidate();
															},
														});
													}}
												>
													Delete
												</Button>
											</div>
										</li>
									);
								})}
							</ul>
						</section>
					))}
				</div>
			)}
		</main>
	);
}
