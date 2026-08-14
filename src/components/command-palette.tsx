import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { useTheme } from "#/hooks/use-theme";
import { cn } from "#/lib/utils";
import {
	exportDraftFn,
	exportResumeFn,
	getBankFn,
	getDraftFn,
	listJobsFn,
	markDraftReadyFn,
	saveJobDesignFn,
	saveProfileDesignFn,
} from "#/server/functions";
import type { ResumeDesign } from "#/shared";
import { FACE_LABEL, FACE_ORDER } from "#/shared/faces";
import { fuzzyFilter } from "#/shared/fuzzy";
import { defaultDesign } from "#/shared/schema/design";
import {
	applyTemplate,
	TEMPLATE_LABEL,
	TEMPLATE_ORDER,
} from "#/shared/templates";

import { downloadBase64 } from "./application/helpers";

type Command = {
	id: string;
	label: string;
	group: string;
	haystack: string;
	run: () => void | Promise<void>;
};

function download(file: { filename: string; mime: string; base64: string }) {
	downloadBase64(file.filename, file.mime, file.base64);
}

export function CommandPalette() {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const [commands, setCommands] = useState<Command[]>([]);
	const restore = useRef<HTMLElement | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listId = useId();
	const navigate = useNavigate();
	const router = useRouter();
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const { setChoice } = useTheme();
	const getBank = useServerFn(getBankFn);
	const listJobs = useServerFn(listJobsFn);
	const getDraft = useServerFn(getDraftFn);
	const saveProfileDesign = useServerFn(saveProfileDesignFn);
	const saveJobDesign = useServerFn(saveJobDesignFn);
	const exportResume = useServerFn(exportResumeFn);
	const exportDraft = useServerFn(exportDraftFn);
	const markReady = useServerFn(markDraftReadyFn);

	function close() {
		setOpen(false);
		setQuery("");
		setActive(0);
		restore.current?.focus();
	}

	useEffect(() => {
		function dismiss() {
			setOpen(false);
			setQuery("");
			setActive(0);
			restore.current?.focus();
		}
		function reveal() {
			restore.current = document.activeElement as HTMLElement | null;
			setOpen(true);
		}
		function onKey(event: KeyboardEvent) {
			if (open && event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				dismiss();
				return;
			}
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				if (open) dismiss();
				else reveal();
			}
		}
		window.addEventListener("keydown", onKey, true);
		window.addEventListener("vitae:open-palette", reveal);
		return () => {
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("vitae:open-palette", reveal);
		};
	}, [open]);

	useEffect(() => {
		if (!open) return;
		inputRef.current?.focus();
		let cancelled = false;

		async function load() {
			const applicationId = pathname.match(/^\/applications\/([^/]+)/)?.[1];
			const [bankState, jobs] = await Promise.all([
				getBank(),
				listJobs().catch(() => []),
			]);
			const bank = bankState.bank;
			const draft = applicationId
				? await getDraft({ data: { jobId: applicationId } }).catch(() => null)
				: null;
			const design: ResumeDesign =
				draft?.document.design ?? bank?.profile.design ?? defaultDesign();

			async function persistDesign(next: ResumeDesign) {
				if (applicationId) {
					await saveJobDesign({ data: { jobId: applicationId, design: next } });
				} else {
					await saveProfileDesign({ data: { design: next } });
				}
				await router.invalidate();
			}

			const next: Command[] = [
				{
					id: "goto-profile",
					label: "Go to profile",
					group: "Go to",
					haystack: "go to profile contact",
					run: () =>
						void navigate({ to: "/profile", search: { section: "contact" } }),
				},
				{
					id: "goto-contact",
					label: "Go to contact",
					group: "Go to",
					haystack: "go to contact section",
					run: () =>
						void navigate({ to: "/profile", search: { section: "contact" } }),
				},
				{
					id: "goto-experience",
					label: "Go to experience",
					group: "Go to",
					haystack: "go to experience roles",
					run: () =>
						void navigate({
							to: "/profile",
							search: { section: "experience" },
						}),
				},
				{
					id: "goto-education",
					label: "Go to education",
					group: "Go to",
					haystack: "go to education",
					run: () =>
						void navigate({
							to: "/profile",
							search: { section: "education" },
						}),
				},
				{
					id: "goto-certs",
					label: "Go to certifications",
					group: "Go to",
					haystack: "go to certifications",
					run: () =>
						void navigate({
							to: "/profile",
							search: { section: "certifications" },
						}),
				},
				{
					id: "goto-skills",
					label: "Go to skills",
					group: "Go to",
					haystack: "go to skills",
					run: () =>
						void navigate({ to: "/profile", search: { section: "skills" } }),
				},
				{
					id: "goto-review",
					label: "Go to needs review",
					group: "Go to",
					haystack: "go to needs review unconfirmed",
					run: () => void navigate({ to: "/profile", search: { review: 1 } }),
				},
				{
					id: "goto-applications",
					label: "Go to applications",
					group: "Go to",
					haystack: "go to applications jobs",
					run: () => void navigate({ to: "/applications" }),
				},
				{
					id: "import",
					label: "Import a resume",
					group: "Go to",
					haystack: "import resume upload pdf docx",
					run: () => void navigate({ to: "/import" }),
				},
			];

			for (const role of bank?.roles ?? []) {
				const name = [role.title, role.employer].filter(Boolean).join(", ");
				next.push({
					id: `role-${role.id}`,
					label: `Role: ${name || "Untitled role"}`,
					group: "Roles",
					haystack: `role ${role.title} ${role.employer}`,
					run: () =>
						void navigate({
							to: "/profile",
							search: { section: "experience" },
							hash: `role-${role.id}`,
						}),
				});
			}

			for (const job of jobs) {
				next.push({
					id: `job-${job.id}`,
					label: `Application: ${job.title ?? "Untitled"}${job.company ? ` · ${job.company}` : ""}`,
					group: "Applications",
					haystack: `application ${job.title ?? ""} ${job.company ?? ""}`,
					run: () =>
						void navigate({
							to: "/applications/$applicationId",
							params: { applicationId: job.id },
						}),
				});
			}

			for (const template of TEMPLATE_ORDER) {
				next.push({
					id: `template-${template}`,
					label: `Template: ${TEMPLATE_LABEL[template]}`,
					group: "Design",
					haystack: `switch template ${TEMPLATE_LABEL[template]}`,
					run: () => persistDesign(applyTemplate(design, template)),
				});
			}

			for (const face of FACE_ORDER) {
				next.push({
					id: `face-${face}`,
					label: `Typeface: ${FACE_LABEL[face]}`,
					group: "Design",
					haystack: `switch typeface ${FACE_LABEL[face]}`,
					run: () =>
						persistDesign({
							...design,
							typography: { ...design.typography, face },
						}),
				});
			}

			next.push(
				{
					id: "paper-letter",
					label: "Paper size: Letter",
					group: "Design",
					haystack: "switch paper size letter us",
					run: () => persistDesign({ ...design, paperSize: "letter" }),
				},
				{
					id: "paper-a4",
					label: "Paper size: A4",
					group: "Design",
					haystack: "switch paper size a4",
					run: () => persistDesign({ ...design, paperSize: "a4" }),
				},
				{
					id: "theme-system",
					label: "Theme: System",
					group: "Theme",
					haystack: "toggle theme system",
					run: () => setChoice("system"),
				},
				{
					id: "theme-light",
					label: "Theme: Light",
					group: "Theme",
					haystack: "toggle theme light",
					run: () => setChoice("light"),
				},
				{
					id: "theme-dark",
					label: "Theme: Dark",
					group: "Theme",
					haystack: "toggle theme dark",
					run: () => setChoice("dark"),
				},
			);

			next.push(
				{
					id: "export-pdf",
					label: "Export PDF",
					group: "Export",
					haystack: "export pdf",
					run: async () => {
						if (draft?.id) {
							if (!draft.ready) {
								toast.error("Approve the draft for export first.");
								return;
							}
							download(
								await exportDraft({
									data: { versionId: draft.id, format: "pdf", design },
								}),
							);
							return;
						}
						download(await exportResume({ data: { format: "pdf", design } }));
					},
				},
				{
					id: "export-docx",
					label: "Export DOCX",
					group: "Export",
					haystack: "export docx word",
					run: async () => {
						if (draft?.id) {
							if (!draft.ready) {
								toast.error("Approve the draft for export first.");
								return;
							}
							download(
								await exportDraft({
									data: { versionId: draft.id, format: "docx", design },
								}),
							);
							return;
						}
						download(await exportResume({ data: { format: "docx", design } }));
					},
				},
				{
					id: "approve-export",
					label: "Approve for export",
					group: "Export",
					haystack: "approve for export mark ready",
					run: async () => {
						if (!draft?.id) {
							toast.error("Compile a draft before approving it for export.");
							return;
						}
						await markReady({ data: { versionId: draft.id, ready: true } });
						await router.invalidate();
						toast.success("Approved for export");
					},
				},
			);

			if (!cancelled) {
				setCommands(next);
				setActive(0);
			}
		}

		void load().catch((cause) => {
			if (!cancelled) {
				toast.error(
					cause instanceof Error ? cause.message : "Could not load commands.",
				);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [
		exportDraft,
		exportResume,
		getBank,
		getDraft,
		listJobs,
		markReady,
		navigate,
		open,
		pathname,
		router,
		saveJobDesign,
		saveProfileDesign,
		setChoice,
	]);

	const visible = fuzzyFilter(query, commands, (item) => item.haystack);
	const current = visible[active];

	if (!open) return null;

	const groups: string[] = [];
	for (const item of visible) {
		if (!groups.includes(item.group)) groups.push(item.group);
	}

	return (
		<div className="cmdk-root">
			<button
				type="button"
				className="cmdk-backdrop"
				aria-label="Close command palette"
				onClick={close}
			/>
			<div
				className="cmdk-dialog"
				role="dialog"
				aria-modal="true"
				aria-label="Command palette"
			>
				<input
					ref={inputRef}
					className="cmdk-input"
					value={query}
					placeholder="Jump, switch, export…"
					aria-label="Search commands"
					aria-controls={listId}
					aria-activedescendant={current ? `cmd-${current.id}` : undefined}
					onChange={(event) => {
						setQuery(event.target.value);
						setActive(0);
					}}
					onKeyDown={(event) => {
						if (event.key === "Escape") {
							event.preventDefault();
							close();
						}
						if (event.key === "ArrowDown") {
							event.preventDefault();
							setActive((index) => Math.min(visible.length - 1, index + 1));
						}
						if (event.key === "ArrowUp") {
							event.preventDefault();
							setActive((index) => Math.max(0, index - 1));
						}
						if (event.key === "Enter" && current) {
							event.preventDefault();
							close();
							void Promise.resolve(current.run()).catch((cause) => {
								toast.error(
									cause instanceof Error
										? cause.message
										: "Could not run that command.",
								);
							});
						}
					}}
				/>
				<div id={listId} className="cmdk-list" role="listbox">
					{visible.length === 0 ? (
						<p className="cmdk-empty">No matching commands</p>
					) : (
						groups.map((group) => (
							<div key={group} className="cmdk-group">
								<p className="cmdk-group-label">{group}</p>
								{visible
									.filter((item) => item.group === group)
									.map((item) => {
										const index = visible.indexOf(item);
										return (
											<button
												key={item.id}
												type="button"
												id={`cmd-${item.id}`}
												role="option"
												aria-selected={index === active}
												className={cn(
													"cmdk-item",
													index === active && "cmdk-item-active",
												)}
												onMouseEnter={() => setActive(index)}
												onClick={() => {
													close();
													void Promise.resolve(item.run()).catch((cause) => {
														toast.error(
															cause instanceof Error
																? cause.message
																: "Could not run that command.",
														);
													});
												}}
											>
												{item.label}
											</button>
										);
									})}
							</div>
						))
					)}
				</div>
			</div>
		</div>
	);
}
