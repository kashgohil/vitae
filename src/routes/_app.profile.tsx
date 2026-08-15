import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ContactSection } from "#/components/profile/contact-section";
import { ExperienceSection } from "#/components/profile/experience-section";
import {
	CertificationsSection,
	EducationSection,
	ProjectsSection,
	PublicationsSection,
	SkillsSection,
} from "#/components/profile/extras-sections";
import {
	isProfileSection,
	type ProfileSection,
} from "#/components/profile/helpers";
import { PreviewPane } from "#/components/profile/preview-pane";
import { ReviewSection } from "#/components/profile/review-section";
import { SectionRail } from "#/components/profile/section-rail";
import { usePreviewMode } from "#/components/resume/preview-chrome";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { SaveStatusProvider } from "#/hooks/use-autosave";
import { getBankFn } from "#/server/functions";

type ProfileSearch = {
	section?: ProfileSection;
	review?: 1;
};

export const Route = createFileRoute("/_app/profile")({
	validateSearch: (search: Record<string, unknown>): ProfileSearch => ({
		section: isProfileSection(search.section) ? search.section : undefined,
		review: search.review === 1 || search.review === "1" ? 1 : undefined,
	}),
	loader: () => getBankFn(),
	component: ProfilePage,
});

function ProfilePage() {
	const { bank } = Route.useLoaderData();
	const search = Route.useSearch();
	const section = search.section ?? "contact";
	const review = search.review === 1;
	const [scratch, setScratch] = useState(false);
	const [previewMode, setPreviewMode] = usePreviewMode();
	const firstRun = !bank && !scratch && !review;

	return (
		<SaveStatusProvider>
			<div className="profile-workspace" data-preview={previewMode}>
				<SectionRail bank={bank} section={section} review={review} />
				<main className="profile-editor">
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
					{firstRun ? (
						<FirstRun onScratch={() => setScratch(true)} />
					) : review ? (
						<ReviewSection bank={bank} />
					) : section === "experience" ? (
						<ExperienceSection bank={bank} />
					) : section === "projects" ? (
						<ProjectsSection bank={bank} />
					) : section === "publications" ? (
						<PublicationsSection bank={bank} />
					) : section === "education" ? (
						<EducationSection bank={bank} />
					) : section === "certifications" ? (
						<CertificationsSection bank={bank} />
					) : section === "skills" ? (
						<SkillsSection bank={bank} />
					) : (
						<ContactSection profile={bank?.profile ?? null} />
					)}
				</main>
				<aside className="profile-preview">
					<PreviewPane bank={bank} />
				</aside>
			</div>
		</SaveStatusProvider>
	);
}

function FirstRun({ onScratch }: { onScratch: () => void }) {
	return (
		<Empty className="border border-dashed border-[var(--hairline-strong)]">
			<EmptyHeader>
				<EmptyTitle>Your profile is empty</EmptyTitle>
				<EmptyDescription>
					Import an existing resume or start from scratch. Facts stay
					unconfirmed until you attest them.
				</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<div className="flex flex-wrap justify-center gap-2">
					<Button asChild>
						<Link to="/import">Upload PDF or DOCX</Link>
					</Button>
					<Button asChild variant="secondary">
						<Link to="/import">Paste text</Link>
					</Button>
					<Button type="button" variant="ghost" onClick={onScratch}>
						Start from scratch
					</Button>
				</div>
			</EmptyContent>
		</Empty>
	);
}
