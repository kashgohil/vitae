import {
	createFileRoute,
	Link,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AreaField, FormActions } from "#/components/field";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { createJobFn, deleteJobFn, listJobsFn } from "#/server/functions";

export const Route = createFileRoute("/_app/applications/")({
	loader: () => listJobsFn(),
	component: ApplicationsPage,
});

function ApplicationsPage() {
	const jobs = Route.useLoaderData();
	const createJob = useServerFn(createJobFn);
	const removeJob = useServerFn(deleteJobFn);
	const navigate = useNavigate();
	const router = useRouter();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	return (
		<main className="page-wrap py-10">
			<h1 className="display-title mt-2 mb-2 text-3xl">Applications</h1>
			<p className="mt-0 mb-6 max-w-xl text-[var(--ink-2)]">
				Paste a posting. Vitae extracts the requirements and writes a brief from
				facts you already attested. Missing skills stay gaps.
			</p>

			<section className="island-shell mb-8 rounded-2xl p-5">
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
					<FormActions>
						<Button type="submit" className="btn-press" disabled={busy}>
							{busy ? "Reading posting…" : "Analyze posting"}
						</Button>
						{error ? <p className="text-sm text-[#8a3d32]">{error}</p> : null}
					</FormActions>
				</form>
			</section>

			<section>
				<p className="island-kicker mb-3">Your applications</p>
				{jobs.length === 0 ? (
					<Empty className="border border-dashed border-[var(--hairline)]">
						<EmptyHeader>
							<EmptyTitle>No applications yet</EmptyTitle>
							<EmptyDescription>
								Paste a posting above to start one.
							</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<ul className="grid gap-3 p-0">
						{jobs.map((job) => (
							<li
								key={job.id}
								className="island-shell flex items-center justify-between gap-3 rounded-xl p-4"
							>
								<div>
									<p className="m-0 font-medium">
										{job.title ?? "Untitled role"}
										{job.company ? ` · ${job.company}` : ""}
									</p>
									<p className="mt-1 mb-0 text-sm text-[var(--ink-2)]">
										{job.brief?.approvedAt ? "Brief approved" : "Brief draft"}
									</p>
								</div>
								<div className="flex gap-2">
									<Button
										asChild
										size="sm"
										variant="secondary"
										className="btn-press"
									>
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
										onClick={async () => {
											await removeJob({ data: { id: job.id } });
											await router.invalidate();
										}}
									>
										Delete
									</Button>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}
