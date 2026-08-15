import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Field } from "#/components/field";
import { Button } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "#/components/ui/empty";
import { Input } from "#/components/ui/input";
import { MonthField } from "#/components/ui/month-field";
import { Textarea } from "#/components/ui/textarea";
import { useAutosave } from "#/hooks/use-autosave";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";
import {
	addCertificationFn,
	addEducationFn,
	addProjectFn,
	addPublicationFn,
	addSkillFn,
	deleteCertificationFn,
	deleteEducationFn,
	deleteProjectFn,
	deletePublicationFn,
	deleteSkillFn,
	restoreCertificationFn,
	restoreEducationFn,
	restoreProjectFn,
	restorePublicationFn,
	restoreSkillFn,
	updateCertificationFn,
	updateEducationFn,
	updateProjectFn,
	updatePublicationFn,
} from "#/server/functions";
import type {
	Certification,
	Education,
	ProfileSkill,
	Project,
	Publication,
	SkillGroup,
} from "#/shared";
import type { Bank } from "#/shared/compile";
import { SUGGESTED_SKILL_GROUPS } from "#/shared/schema/profile";

import { focusFirstField, isValidUrl, useRefresh } from "./helpers";

function NeedsProfile({ title }: { title: string }) {
	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<h1>{title}</h1>
			</div>
			<Empty className="mt-6 border border-dashed border-[var(--hairline-strong)]">
				<EmptyHeader>
					<EmptyTitle>Add your contact details first</EmptyTitle>
					<EmptyDescription>
						These entries live on your profile.
					</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button asChild>
						<Link to="/profile" search={{ section: "contact" }}>
							Go to contact
						</Link>
					</Button>
				</EmptyContent>
			</Empty>
		</section>
	);
}

type EducationDraft = {
	institution: string;
	degree: string;
	field: string;
	startDate: string | undefined;
	endDate: string | undefined;
};

function EducationCard({ item }: { item: Education }) {
	const update = useServerFn(updateEducationFn);
	const remove = useServerFn(deleteEducationFn);
	const restore = useServerFn(restoreEducationFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState<EducationDraft>({
		institution: item.institution,
		degree: item.degree ?? "",
		field: item.field ?? "",
		startDate: item.startDate,
		endDate: item.endDate,
	});

	const { flush } = useAutosave({
		value: draft,
		commit: async (next) => {
			await update({
				data: {
					id: item.id,
					institution: next.institution,
					degree: next.degree,
					field: next.field,
					startDate: next.startDate,
					endDate: next.endDate,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<EducationDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`education-${item.id}`}
			className="field-grid border border-[var(--hairline)] p-4"
		>
			<Field label="Institution">
				<Input
					value={draft.institution}
					onChange={(event) => patch({ institution: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<div className="grid gap-3 sm:grid-cols-2">
				<Field label="Degree">
					<Input
						value={draft.degree}
						onChange={(event) => patch({ degree: event.target.value })}
						onBlur={() => void flush()}
					/>
				</Field>
				<Field label="Field">
					<Input
						value={draft.field}
						onChange={(event) => patch({ field: event.target.value })}
						onBlur={() => void flush()}
					/>
				</Field>
			</div>
			<div className="grid gap-3 sm:grid-cols-2">
				<MonthField
					label="Start"
					value={draft.startDate}
					optional
					onChange={(value) =>
						patch({ startDate: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
				<MonthField
					label="End"
					value={draft.endDate}
					optional
					onChange={(value) =>
						patch({ endDate: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
			</div>
			<div className="flex justify-end">
				<Button
					type="button"
					size="sm"
					variant="ghost"
					onClick={() => {
						void undoableDelete({
							title: "Education deleted",
							onDelete: async () => {
								await remove({ data: { id: item.id } });
								await refresh();
							},
							restore: async () => {
								await restore({ data: { id: item.id } });
								await refresh();
							},
						});
					}}
				>
					Delete
				</Button>
			</div>
		</article>
	);
}

export function EducationSection({ bank }: { bank: Bank | null }) {
	const addEducation = useServerFn(addEducationFn);
	const refresh = useRefresh();
	const items = bank?.education ?? [];

	if (!bank) return <NeedsProfile title="Education" />;

	async function create() {
		const created = await addEducation({
			data: { institution: "" },
		});
		await refresh();
		focusFirstField(`education-${created.id}`);
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Education</h1>
					<p>
						{items.length} {items.length === 1 ? "entry" : "entries"}
					</p>
				</div>
			</div>
			{items.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No education yet</EmptyTitle>
						<EmptyDescription>
							Add a school or program when you want it on the page.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button type="button" onClick={() => void create()}>
							Add education
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="grid gap-3">
					{items.map((item) => (
						<EducationCard key={item.id} item={item} />
					))}
					<Button
						type="button"
						variant="secondary"
						className="w-fit"
						onClick={() => void create()}
					>
						Add education
					</Button>
				</div>
			)}
		</section>
	);
}

type ProjectDraft = {
	name: string;
	description: string;
	url: string;
	startDate: string | undefined;
	endDate: string | undefined;
};

function ProjectCard({ item }: { item: Project }) {
	const update = useServerFn(updateProjectFn);
	const remove = useServerFn(deleteProjectFn);
	const restore = useServerFn(restoreProjectFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState<ProjectDraft>({
		name: item.name,
		description: item.description ?? "",
		url: item.url ?? "",
		startDate: item.startDate,
		endDate: item.endDate,
	});

	const { flush } = useAutosave({
		value: draft,
		ready: (next) => !next.url.trim() || isValidUrl(next.url.trim()),
		commit: async (next) => {
			await update({
				data: {
					id: item.id,
					name: next.name,
					description: next.description,
					url: next.url,
					startDate: next.startDate,
					endDate: next.endDate,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<ProjectDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`project-${item.id}`}
			className="field-grid border border-[var(--hairline)] p-4"
		>
			<Field label="Name">
				<Input
					value={draft.name}
					onChange={(event) => patch({ name: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<Field label="Description">
				<Textarea
					value={draft.description}
					onChange={(event) => patch({ description: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<Field label="URL">
				<Input
					type="url"
					value={draft.url}
					onChange={(event) => patch({ url: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<div className="grid gap-3 sm:grid-cols-2">
				<MonthField
					label="Start"
					value={draft.startDate}
					optional
					onChange={(value) =>
						patch({ startDate: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
				<MonthField
					label="End"
					value={draft.endDate}
					optional
					onChange={(value) =>
						patch({ endDate: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
			</div>
			<div className="flex justify-end">
				<Button
					type="button"
					size="sm"
					variant="ghost"
					onClick={() => {
						void undoableDelete({
							title: "Project deleted",
							onDelete: async () => {
								await remove({ data: { id: item.id } });
								await refresh();
							},
							restore: async () => {
								await restore({ data: { id: item.id } });
								await refresh();
							},
						});
					}}
				>
					Delete
				</Button>
			</div>
		</article>
	);
}

export function ProjectsSection({ bank }: { bank: Bank | null }) {
	const addProject = useServerFn(addProjectFn);
	const refresh = useRefresh();
	const items = bank?.projects ?? [];

	if (!bank) return <NeedsProfile title="Projects" />;

	async function create() {
		const created = await addProject({
			data: { name: "", url: "" },
		});
		await refresh();
		focusFirstField(`project-${created.id}`);
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Projects</h1>
					<p>
						{items.length} {items.length === 1 ? "entry" : "entries"}
					</p>
				</div>
			</div>
			{items.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No projects yet</EmptyTitle>
						<EmptyDescription>
							Add a project when you want it on the page.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button type="button" onClick={() => void create()}>
							Add project
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="grid gap-3">
					{items.map((item) => (
						<ProjectCard key={item.id} item={item} />
					))}
					<Button
						type="button"
						variant="secondary"
						className="w-fit"
						onClick={() => void create()}
					>
						Add project
					</Button>
				</div>
			)}
		</section>
	);
}

type PublicationDraft = {
	title: string;
	venue: string;
	detail: string;
	url: string;
	date: string | undefined;
};

function PublicationCard({ item }: { item: Publication }) {
	const update = useServerFn(updatePublicationFn);
	const remove = useServerFn(deletePublicationFn);
	const restore = useServerFn(restorePublicationFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState<PublicationDraft>({
		title: item.title,
		venue: item.venue ?? "",
		detail: item.detail ?? "",
		url: item.url ?? "",
		date: item.date,
	});

	const { flush } = useAutosave({
		value: draft,
		ready: (next) => !next.url.trim() || isValidUrl(next.url.trim()),
		commit: async (next) => {
			await update({
				data: {
					id: item.id,
					title: next.title,
					venue: next.venue,
					detail: next.detail,
					url: next.url,
					date: next.date,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<PublicationDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`publication-${item.id}`}
			className="field-grid border border-[var(--hairline)] p-4"
		>
			<Field label="Title">
				<Input
					value={draft.title}
					onChange={(event) => patch({ title: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<Field label="Where it appeared">
				<Input
					value={draft.venue}
					placeholder="Recent Trends in Electronics and Communication"
					onChange={(event) => patch({ venue: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<Field label="Rest of the citation">
				<Input
					value={draft.detail}
					placeholder="pp. 169-180, Springer, Singapore"
					onChange={(event) => patch({ detail: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<div className="grid gap-3 sm:grid-cols-2">
				<MonthField
					label="Date"
					value={draft.date}
					optional
					onChange={(value) =>
						patch({ date: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
				<Field label="URL">
					<Input
						type="url"
						value={draft.url}
						onChange={(event) => patch({ url: event.target.value })}
						onBlur={() => void flush()}
					/>
				</Field>
			</div>
			<div className="flex justify-end">
				<Button
					type="button"
					size="sm"
					variant="ghost"
					onClick={() => {
						void undoableDelete({
							title: "Publication deleted",
							onDelete: async () => {
								await remove({ data: { id: item.id } });
								await refresh();
							},
							restore: async () => {
								await restore({ data: { id: item.id } });
								await refresh();
							},
						});
					}}
				>
					Delete
				</Button>
			</div>
		</article>
	);
}

export function PublicationsSection({ bank }: { bank: Bank | null }) {
	const addPublication = useServerFn(addPublicationFn);
	const refresh = useRefresh();
	const items = bank?.publications ?? [];

	if (!bank) return <NeedsProfile title="Publications" />;

	async function create() {
		const created = await addPublication({
			data: { title: "", url: "" },
		});
		await refresh();
		focusFirstField(`publication-${created.id}`);
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Publications</h1>
					<p>
						{items.length} {items.length === 1 ? "entry" : "entries"}
					</p>
				</div>
			</div>
			{items.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No publications yet</EmptyTitle>
						<EmptyDescription>
							Add a paper when you want it on the page.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button type="button" onClick={() => void create()}>
							Add publication
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="grid gap-3">
					{items.map((item) => (
						<PublicationCard key={item.id} item={item} />
					))}
					<Button
						type="button"
						variant="secondary"
						className="w-fit"
						onClick={() => void create()}
					>
						Add publication
					</Button>
				</div>
			)}
		</section>
	);
}

type CertDraft = {
	name: string;
	issuer: string;
	date: string | undefined;
	url: string;
};

function CertificationCard({ item }: { item: Certification }) {
	const update = useServerFn(updateCertificationFn);
	const remove = useServerFn(deleteCertificationFn);
	const restore = useServerFn(restoreCertificationFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();
	const [draft, setDraft] = useState<CertDraft>({
		name: item.name,
		issuer: item.issuer ?? "",
		date: item.date,
		url: item.url ?? "",
	});

	const { flush } = useAutosave({
		value: draft,
		ready: (next) => !next.url.trim() || isValidUrl(next.url.trim()),
		commit: async (next) => {
			await update({
				data: {
					id: item.id,
					name: next.name,
					issuer: next.issuer,
					date: next.date,
					url: next.url,
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<CertDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<article
			id={`cert-${item.id}`}
			className="field-grid border border-[var(--hairline)] p-4"
		>
			<Field label="Name">
				<Input
					value={draft.name}
					onChange={(event) => patch({ name: event.target.value })}
					onBlur={() => void flush()}
				/>
			</Field>
			<div className="grid gap-3 sm:grid-cols-3">
				<Field label="Issuer">
					<Input
						value={draft.issuer}
						onChange={(event) => patch({ issuer: event.target.value })}
						onBlur={() => void flush()}
					/>
				</Field>
				<MonthField
					label="Date"
					value={draft.date}
					optional
					onChange={(value) =>
						patch({ date: typeof value === "string" ? value : undefined })
					}
					onBlur={() => void flush()}
				/>
				<Field label="URL">
					<Input
						type="url"
						value={draft.url}
						onChange={(event) => patch({ url: event.target.value })}
						onBlur={() => void flush()}
					/>
				</Field>
			</div>
			<div className="flex justify-end">
				<Button
					type="button"
					size="sm"
					variant="ghost"
					onClick={() => {
						void undoableDelete({
							title: "Certification deleted",
							onDelete: async () => {
								await remove({ data: { id: item.id } });
								await refresh();
							},
							restore: async () => {
								await restore({ data: { id: item.id } });
								await refresh();
							},
						});
					}}
				>
					Delete
				</Button>
			</div>
		</article>
	);
}

export function CertificationsSection({ bank }: { bank: Bank | null }) {
	const addCertification = useServerFn(addCertificationFn);
	const refresh = useRefresh();
	const items = bank?.certifications ?? [];

	if (!bank) return <NeedsProfile title="Certifications" />;

	async function create() {
		const created = await addCertification({
			data: { name: "", url: "" },
		});
		await refresh();
		focusFirstField(`cert-${created.id}`);
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Certifications</h1>
					<p>
						{items.length} {items.length === 1 ? "entry" : "entries"}
					</p>
				</div>
			</div>
			{items.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No certifications yet</EmptyTitle>
						<EmptyDescription>
							Add a certification when you want it on the page.
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button type="button" onClick={() => void create()}>
							Add certification
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<div className="grid gap-3">
					{items.map((item) => (
						<CertificationCard key={item.id} item={item} />
					))}
					<Button
						type="button"
						variant="secondary"
						className="w-fit"
						onClick={() => void create()}
					>
						Add certification
					</Button>
				</div>
			)}
		</section>
	);
}

function SkillChip({ item }: { item: ProfileSkill }) {
	const remove = useServerFn(deleteSkillFn);
	const restore = useServerFn(restoreSkillFn);
	const undoableDelete = useUndoableDelete();
	const refresh = useRefresh();

	return (
		<li className="flex items-center gap-2 border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-1 text-[13px]">
			<span>{item.name}</span>
			<span className="text-[12px] text-[var(--ink-3)]">{item.group}</span>
			<Button
				type="button"
				size="sm"
				variant="ghost"
				className="h-6 px-2"
				aria-label={`Remove ${item.name}`}
				onClick={() => {
					void undoableDelete({
						title: "Skill deleted",
						onDelete: async () => {
							await remove({ data: { id: item.id } });
							await refresh();
						},
						restore: async () => {
							await restore({ data: { id: item.id } });
							await refresh();
						},
					});
				}}
			>
				Remove
			</Button>
		</li>
	);
}

export function SkillsSection({ bank }: { bank: Bank | null }) {
	const addSkill = useServerFn(addSkillFn);
	const refresh = useRefresh();
	const [name, setName] = useState("");
	const [group, setGroup] = useState<SkillGroup>("Languages");
	const known = [
		...new Set([
			...(bank?.skills ?? []).map((item) => item.group),
			...SUGGESTED_SKILL_GROUPS,
		]),
	];
	const items = bank?.skills ?? [];

	if (!bank) return <NeedsProfile title="Skills" />;

	async function create() {
		const trimmed = name.trim();
		const label = group.trim();
		if (!trimmed || !label) return;
		await addSkill({ data: { name: trimmed, group: label } });
		setName("");
		await refresh();
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Skills</h1>
					<p>
						{items.length} {items.length === 1 ? "skill" : "skills"}
					</p>
				</div>
			</div>
			{items.length === 0 ? (
				<Empty className="border border-dashed border-[var(--hairline-strong)]">
					<EmptyHeader>
						<EmptyTitle>No skills yet</EmptyTitle>
						<EmptyDescription>
							Add a skill to list it on the page.
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<ul className="m-0 flex flex-wrap gap-2 p-0">
					{items.map((item) => (
						<SkillChip key={item.id} item={item} />
					))}
				</ul>
			)}
			<div className="mt-5 grid grid-cols-[minmax(0,1fr)_10rem_auto] items-center gap-3">
				<Input
					value={name}
					aria-label="Skill"
					onChange={(event) => setName(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							void create();
						}
					}}
				/>
				<Input
					value={group}
					aria-label="Group"
					list="skill-groups"
					onChange={(event) => setGroup(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							void create();
						}
					}}
				/>
				<datalist id="skill-groups">
					{known.map((item) => (
						<option key={item} value={item} />
					))}
				</datalist>
				<Button
					type="button"
					onClick={() => void create()}
					disabled={!name.trim()}
				>
					Add skill
				</Button>
			</div>
		</section>
	);
}
