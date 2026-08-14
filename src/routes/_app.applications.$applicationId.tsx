import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { DraftPanel } from "#/components/editor/draft";
import { AreaField, FormActions, NativeSelect } from "#/components/field";
import { Button } from "#/components/ui/button";
import {
	approveBriefFn,
	getBankFn,
	getDraftFn,
	getJobFn,
	refreshBriefFn,
	saveBriefFn,
} from "#/server/functions";

export const Route = createFileRoute("/_app/applications/$applicationId")({
	loader: async ({ params }) => {
		const [job, bankState, draft] = await Promise.all([
			getJobFn({ data: { id: params.applicationId } }),
			getBankFn(),
			getDraftFn({ data: { jobId: params.applicationId } }),
		]);
		return { job, bank: bankState.bank, draft };
	},
	component: ApplicationPage,
});

function ApplicationPage() {
	const { job, bank, draft } = Route.useLoaderData();
	const saveBrief = useServerFn(saveBriefFn);
	const approveBrief = useServerFn(approveBriefFn);
	const refreshBrief = useServerFn(refreshBriefFn);
	const router = useRouter();
	const [error, setError] = useState<string | null>(null);
	const brief = job.brief?.content;
	const evidenceById = new Map(
		(bank?.roles ?? []).flatMap((role) =>
			role.evidence.map((item) => [item.id, { item, role }] as const),
		),
	);

	return (
		<main className="page-wrap py-10">
			<p className="mb-3 text-sm">
				<Link to="/applications" className="text-[var(--ink-2)]">
					← Applications
				</Link>
			</p>
			<p className="island-kicker">Strategy brief</p>
			<h1 className="display-title mt-2 mb-1 text-3xl">
				{job.title ?? "Untitled role"}
			</h1>
			<p className="mt-0 mb-8 text-[var(--ink-2)]">
				{job.company ?? "Company not extracted"}
				{job.brief?.approvedAt ? " · approved" : " · draft"}
			</p>

			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
				<div className="grid gap-4">
					<section className="island-shell rounded-2xl p-5">
						<p className="island-kicker">What the posting wants</p>
						{job.jobProfile ? (
							<dl className="mt-4 grid gap-3 text-sm">
								<Fact label="Seniority" value={job.jobProfile.seniority} />
								<Fact
									label="Required"
									value={job.jobProfile.requiredSkills.join(", ")}
								/>
								<Fact
									label="Preferred"
									value={job.jobProfile.preferredSkills.join(", ")}
								/>
								<Fact
									label="Exact phrases"
									value={job.jobProfile.exactPhrases.join(", ")}
								/>
								<Fact
									label="Hard filters"
									value={[
										job.jobProfile.hardFilters.years
											? `${job.jobProfile.hardFilters.years}+ years`
											: null,
										job.jobProfile.hardFilters.degree,
										job.jobProfile.hardFilters.location,
										...job.jobProfile.hardFilters.certifications,
									]
										.filter(Boolean)
										.join(" · ")}
								/>
							</dl>
						) : (
							<p className="mt-3 text-sm">No analysis stored.</p>
						)}
					</section>

					{brief ? (
						<section className="island-shell rounded-2xl p-5">
							<p className="island-kicker">Brief</p>
							<form
								className="field-grid mt-4"
								onSubmit={async (event) => {
									event.preventDefault();
									const form = new FormData(event.currentTarget);
									try {
										setError(null);
										await saveBrief({
											data: {
												jobId: job.id,
												positioning: String(form.get("positioning") ?? ""),
												pageCount: Number(form.get("pageCount")) as 1 | 2,
											},
										});
										await router.invalidate();
									} catch (cause) {
										setError(
											cause instanceof Error
												? cause.message
												: "Could not save.",
										);
									}
								}}
							>
								<AreaField
									label="Positioning"
									name="positioning"
									defaultValue={brief.positioning}
								/>
								<NativeSelect
									label="Length"
									name="pageCount"
									defaultValue={String(brief.pageCount)}
								>
									<option value="1">1 page</option>
									<option value="2">2 pages</option>
								</NativeSelect>
								<FormActions>
									<Button type="submit" size="sm" className="btn-press">
										Save edits
									</Button>
									<Button
										type="button"
										size="sm"
										variant="secondary"
										className="btn-press"
										onClick={async () => {
											await refreshBrief({ data: { jobId: job.id } });
											await router.invalidate();
										}}
									>
										Rebuild from profile
									</Button>
									<Button
										type="button"
										size="sm"
										className="btn-press"
										onClick={async () => {
											await approveBrief({ data: { jobId: job.id } });
											await router.invalidate();
										}}
									>
										Approve brief
									</Button>
								</FormActions>
								{error ? (
									<p className="text-sm text-[#8a3d32]">{error}</p>
								) : null}
							</form>

							<div className="mt-6 grid gap-4 text-sm">
								<div>
									<p className="field-label">Title on the page</p>
									<p className="m-0">
										{brief.titleStrategy.targetTitle} in the headline only.
										Historical titles stay as written.
									</p>
								</div>
								<div>
									<p className="field-label">Lead with these facts</p>
									{brief.leadEvidenceIds.length === 0 ? (
										<p className="m-0 text-[var(--ink-2)]">
											No confirmed facts match yet. Add facts in your profile.
										</p>
									) : (
										<ul className="mt-1 mb-0 pl-5">
											{brief.leadEvidenceIds.map((id) => {
												const hit = evidenceById.get(id);
												return (
													<li key={id}>
														{hit
															? `${hit.item.action} ${hit.item.object} · ${hit.role.employer}`
															: id}
													</li>
												);
											})}
										</ul>
									)}
								</div>
								<div>
									<p className="field-label">Keyword placement</p>
									<ul className="mt-1 mb-0 pl-5">
										{brief.keywordPlan.map((item) => (
											<li key={`${item.term}-${item.slot}`}>
												{item.term} → {item.slot}
											</li>
										))}
									</ul>
								</div>
								<div>
									<p className="field-label">Omit</p>
									<p className="m-0">
										{brief.omit.length > 0
											? brief.omit.join(", ")
											: "Nothing obvious to drop."}
									</p>
								</div>
							</div>
						</section>
					) : null}
				</div>

				<aside className="grid gap-4">
					<section className="island-shell rounded-2xl p-5">
						<p className="island-kicker">Gaps</p>
						<p className="mt-2 mb-3 text-sm text-[var(--ink-2)]">
							These are missing from your profile. They will not be invented.
						</p>
						{brief && brief.gaps.length > 0 ? (
							<ul className="m-0 grid gap-2 p-0">
								{brief.gaps.map((gap) => (
									<li
										key={gap.skill}
										className="rounded-lg border border-[var(--hairline)] px-3 py-2 text-sm"
									>
										<span className="font-medium">{gap.skill}</span>
										<span className="ml-2 text-[var(--ink-2)]">
											{gap.required ? "required" : "preferred"}
										</span>
									</li>
								))}
							</ul>
						) : (
							<p className="m-0 text-sm">No gaps against this posting.</p>
						)}
					</section>
				</aside>
			</div>

			<div className="mt-4">
				<DraftPanel
					jobId={job.id}
					draft={draft}
					approved={Boolean(job.brief?.approvedAt)}
				/>
			</div>
		</main>
	);
}

function Fact({ label, value }: { label: string; value?: string }) {
	return (
		<div>
			<dt className="field-label mb-0">{label}</dt>
			<dd className="m-0">{value || "—"}</dd>
		</div>
	);
}
