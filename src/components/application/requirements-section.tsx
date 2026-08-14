import type { ReactNode } from "react";

import { StatusChip } from "#/components/application/status-chip";
import type { JobFit, JobProfile, SkillFitStatus } from "#/shared";

import { skillChip } from "./helpers";

export function RequirementsSection({
	jobProfile,
	fit,
}: {
	jobProfile?: JobProfile;
	fit: JobFit | null;
}) {
	if (!jobProfile) {
		return (
			<section>
				<Header />
				<p className="mt-4 text-[14px] text-[var(--ink-2)]">
					No analysis stored for this posting.
				</p>
			</section>
		);
	}
	const requiredStatus = new Map(
		(fit?.requiredSkills ?? []).map((item) => [item.skill, item.status]),
	);
	const preferredStatus = new Map(
		(fit?.preferredSkills ?? []).map((item) => [item.skill, item.status]),
	);
	const certStatus = new Map(
		(fit?.certifications ?? []).map((item) => [item.name, item.present]),
	);

	const hardBits = [
		jobProfile.hardFilters.years
			? `${jobProfile.hardFilters.years}+ years`
			: null,
		jobProfile.hardFilters.degree,
		jobProfile.hardFilters.location,
	].filter(Boolean) as string[];

	return (
		<section className="grid gap-6">
			<Header />
			<div className="grid gap-3">
				<Fact
					label="Seniority"
					value={jobProfile.seniority}
					status={
						fit
							? fit.seniorityAligned
								? "present-with-recency"
								: "missing"
							: undefined
					}
				/>
				{jobProfile.requiredSkills.length > 0 ? (
					<Group label="Required">
						{jobProfile.requiredSkills.map((skill) => (
							<Named
								key={skill}
								label={skill}
								status={requiredStatus.get(skill)}
							/>
						))}
					</Group>
				) : null}
				{jobProfile.preferredSkills.length > 0 ? (
					<Group label="Preferred">
						{jobProfile.preferredSkills.map((skill) => (
							<Named
								key={skill}
								label={skill}
								status={preferredStatus.get(skill)}
							/>
						))}
					</Group>
				) : null}
				{jobProfile.exactPhrases.length > 0 ? (
					<Group label="Exact phrases">
						{jobProfile.exactPhrases.map((phrase) => (
							<p
								key={phrase}
								className="m-0 text-[14px] leading-[1.6] text-[var(--ink)]"
							>
								{phrase}
							</p>
						))}
					</Group>
				) : null}
				{hardBits.length > 0 ||
				jobProfile.hardFilters.certifications.length > 0 ? (
					<Group label="Hard filters">
						{hardBits.map((item) => (
							<p key={item} className="m-0 text-[14px] leading-[1.6]">
								{item}
							</p>
						))}
						{jobProfile.hardFilters.certifications.map((name) => (
							<Named
								key={name}
								label={name}
								status={
									certStatus.has(name)
										? certStatus.get(name)
											? "present-with-recency"
											: "missing"
										: undefined
								}
							/>
						))}
					</Group>
				) : null}
			</div>
		</section>
	);
}

function Header() {
	return (
		<div>
			<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
				Requirements
			</h1>
			<p className="mt-1 text-[14px] text-[var(--ink-2)]">
				Named requirements from the posting. Missing skills stay gaps.
			</p>
		</div>
	);
}

function Fact({
	label,
	value,
	status,
}: {
	label: string;
	value?: string;
	status?: SkillFitStatus;
}) {
	if (!value) return null;
	return (
		<div className="flex flex-wrap items-center justify-between gap-2">
			<div>
				<p className="m-0 text-[12px] text-[var(--ink-2)]">{label}</p>
				<p className="m-0 text-[14px] leading-[1.6]">{value}</p>
			</div>
			{status ? <FitChip status={status} /> : null}
		</div>
	);
}

function Group({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="grid gap-2">
			<p className="m-0 text-[12px] text-[var(--ink-2)]">{label}</p>
			{children}
		</div>
	);
}

function Named({ label, status }: { label: string; status?: SkillFitStatus }) {
	return (
		<div className="flex items-center justify-between gap-3 rounded-[7px] border border-[var(--hairline)] px-3 py-2">
			<p className="m-0 text-[14px]">{label}</p>
			{status ? <FitChip status={status} /> : null}
		</div>
	);
}

function FitChip({ status }: { status: SkillFitStatus }) {
	const chip = skillChip(status);
	return <StatusChip tone={chip.tone}>{chip.label}</StatusChip>;
}
