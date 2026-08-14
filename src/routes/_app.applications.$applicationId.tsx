import { createFileRoute } from "@tanstack/react-router";

import { BriefSection } from "#/components/application/brief-section";
import { ChecksSection } from "#/components/application/checks-section";
import { DraftSection } from "#/components/application/draft-section";
import {
	type ApplicationSection,
	isApplicationSection,
} from "#/components/application/helpers";
import { PreviewPane } from "#/components/application/preview-pane";
import { RequirementsSection } from "#/components/application/requirements-section";
import { SectionRail } from "#/components/application/section-rail";
import { usePreviewMode } from "#/components/resume/preview-chrome";
import { Button } from "#/components/ui/button";
import { SaveStatusProvider } from "#/hooks/use-autosave";
import { CompileStatusProvider } from "#/hooks/use-compile-status";
import { getBankFn, getDraftFn, getJobFn } from "#/server/functions";
import { compileDocument } from "#/shared/compile";
import { scoreJobFit } from "#/shared/fit";

type ApplicationSearch = {
	section?: ApplicationSection;
};

export const Route = createFileRoute("/_app/applications/$applicationId")({
	validateSearch: (search: Record<string, unknown>): ApplicationSearch => ({
		section: isApplicationSection(search.section) ? search.section : undefined,
	}),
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
	const search = Route.useSearch();
	const approved = Boolean(job.brief?.approvedAt);
	const section = search.section ?? (approved ? "draft" : "brief");
	const [previewMode, setPreviewMode] = usePreviewMode();
	const brief = job.brief?.content ?? null;
	const fit =
		job.jobProfile && bank
			? scoreJobFit(compileDocument(bank, bank.profile.design), job.jobProfile)
			: null;

	return (
		<SaveStatusProvider>
			<CompileStatusProvider>
				<div className="application-workspace" data-preview={previewMode}>
					<SectionRail
						applicationId={job.id}
						title={job.title}
						company={job.company}
						section={section}
						jobProfile={job.jobProfile ?? null}
						brief={brief}
						approved={approved}
						draft={draft}
					/>
					<main className="application-editor">
						<div className="mb-4 flex justify-end">
							<Button
								type="button"
								size="sm"
								variant="secondary"
								className="preview-toggle"
								onClick={() =>
									setPreviewMode((mode) =>
										mode === "closed" ? "open" : "closed",
									)
								}
								aria-expanded={previewMode !== "closed"}
							>
								{previewMode === "closed" ? "Preview" : "Hide preview"}
							</Button>
						</div>
						{section === "requirements" ? (
							<RequirementsSection jobProfile={job.jobProfile} fit={fit} />
						) : section === "brief" ? (
							<BriefSection
								jobId={job.id}
								brief={brief}
								approved={approved}
								bank={bank}
							/>
						) : section === "checks" ? (
							<ChecksSection draft={draft} />
						) : (
							<DraftSection
								jobId={job.id}
								draft={draft}
								approved={approved}
								bank={bank}
								rawJd={job.rawJd}
							/>
						)}
					</main>
					<aside className="application-preview">
						<PreviewPane
							document={draft?.document ?? null}
							versionId={draft?.id}
							jobId={job.id}
							ready={Boolean(draft?.ready)}
							checklist={draft?.checklist}
							profileDesign={bank?.profile.design}
							applicationOverrides={Boolean(job.design)}
							fill={previewMode === "full"}
						/>
					</aside>
				</div>
			</CompileStatusProvider>
		</SaveStatusProvider>
	);
}
