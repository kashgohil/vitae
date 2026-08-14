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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { useAutosave } from "#/hooks/use-autosave";
import { useUndoableDelete } from "#/hooks/use-undoable-delete";
import {
	addCertificationFn,
	addEducationFn,
	addSkillFn,
	deleteCertificationFn,
	deleteEducationFn,
	deleteSkillFn,
	restoreCertificationFn,
	restoreEducationFn,
	restoreSkillFn,
	updateCertificationFn,
	updateEducationFn,
} from "#/server/functions";
import type {
	Certification,
	Education,
	ProfileSkill,
	SkillGroup,
} from "#/shared";
import type { Bank } from "#/shared/compile";

import { focusFirstField, isValidUrl, useRefresh } from "./helpers";

function NeedsProfile({ title }: { title: string }) {
	return (
		<section>
			<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
				{title}
			</h1>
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
			className="field-grid rounded-[10px] border border-[var(--hairline)] p-4"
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
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Education
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{items.length} {items.length === 1 ? "entry" : "entries"}
				</p>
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
			className="field-grid rounded-[10px] border border-[var(--hairline)] p-4"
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
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Certifications
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{items.length} {items.length === 1 ? "entry" : "entries"}
				</p>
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
		<li className="flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-1 text-[13px]">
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
	const [group, setGroup] = useState<SkillGroup>("technical");
	const items = bank?.skills ?? [];

	if (!bank) return <NeedsProfile title="Skills" />;

	async function create() {
		const trimmed = name.trim();
		if (!trimmed) return;
		await addSkill({ data: { name: trimmed, group } });
		setName("");
		await refresh();
	}

	return (
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Skills
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					{items.length} {items.length === 1 ? "skill" : "skills"}
				</p>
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
			<div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
				<Field label="Skill">
					<Input
						value={name}
						onChange={(event) => setName(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								void create();
							}
						}}
					/>
				</Field>
				<Field label="Group">
					<Select
						value={group}
						onValueChange={(value) => setGroup(value as SkillGroup)}
					>
						<SelectTrigger className="w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="technical">Technical</SelectItem>
							<SelectItem value="tools">Tools</SelectItem>
							<SelectItem value="methodologies">Methods</SelectItem>
							<SelectItem value="languages">Languages</SelectItem>
						</SelectContent>
					</Select>
				</Field>
				<div className="flex items-end">
					<Button
						type="button"
						size="sm"
						onClick={() => void create()}
						disabled={!name.trim()}
					>
						Add skill
					</Button>
				</div>
			</div>
		</section>
	);
}
