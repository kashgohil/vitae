import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useState } from "react";

import {
	AreaField,
	Field,
	FormActions,
	NativeSelect,
	TextField,
} from "#/components/field";
import { Button } from "#/components/ui/button";
import {
	addCertificationFn,
	addEducationFn,
	addEvidenceFn,
	addRoleFn,
	addSkillFn,
	deleteCertificationFn,
	deleteEducationFn,
	deleteEvidenceFn,
	deleteRoleFn,
	deleteSkillFn,
	saveContactFn,
	updateEvidenceFn,
	updateRoleFn,
} from "#/server/functions";
import type { Bank } from "#/shared/compile";

function useRefresh() {
	const router = useRouter();
	return () => router.invalidate();
}

function readForm(event: FormEvent<HTMLFormElement>) {
	return new FormData(event.currentTarget);
}

function str(form: FormData, key: string) {
	return String(form.get(key) ?? "");
}

export function ContactForm({ bank }: { bank: Bank | null }) {
	const save = useServerFn(saveContactFn);
	const refresh = useRefresh();
	const [error, setError] = useState<string | null>(null);
	const profile = bank?.profile;
	const linkedin = profile?.links.find((link) =>
		/linkedin/i.test(link.label),
	)?.url;
	const website = profile?.links.find(
		(link) => !/linkedin/i.test(link.label),
	)?.url;

	return (
		<section className="island-shell rounded-2xl p-5">
			<p className="island-kicker">Contact</p>
			<form
				className="field-grid mt-4"
				onSubmit={async (event) => {
					event.preventDefault();
					const form = readForm(event);
					const links = [
						str(form, "linkedin")
							? { label: "LinkedIn", url: str(form, "linkedin") }
							: null,
						str(form, "website")
							? { label: "Website", url: str(form, "website") }
							: null,
					].filter(Boolean) as { label: string; url: string }[];
					try {
						setError(null);
						await save({
							data: {
								fullName: str(form, "fullName"),
								headline: str(form, "headline"),
								email: str(form, "email"),
								phone: str(form, "phone"),
								city: str(form, "city"),
								region: str(form, "region"),
								country: str(form, "country"),
								links,
							},
						});
						await refresh();
					} catch (cause) {
						setError(
							cause instanceof Error ? cause.message : "Could not save.",
						);
					}
				}}
			>
				<TextField
					label="Full name"
					name="fullName"
					defaultValue={profile?.fullName}
					required
				/>
				<TextField
					label="Headline"
					name="headline"
					defaultValue={profile?.headline}
					placeholder="Senior software engineer"
				/>
				<div className="grid gap-3 sm:grid-cols-2">
					<TextField
						label="Email"
						name="email"
						type="email"
						defaultValue={profile?.email}
						required
					/>
					<TextField label="Phone" name="phone" defaultValue={profile?.phone} />
				</div>
				<div className="grid gap-3 sm:grid-cols-3">
					<TextField label="City" name="city" defaultValue={profile?.city} />
					<TextField
						label="Region"
						name="region"
						defaultValue={profile?.region}
					/>
					<TextField
						label="Country"
						name="country"
						defaultValue={profile?.country}
					/>
				</div>
				<div className="grid gap-3 sm:grid-cols-2">
					<TextField
						label="LinkedIn"
						name="linkedin"
						type="url"
						defaultValue={linkedin}
						placeholder="https://"
					/>
					<TextField
						label="Website"
						name="website"
						type="url"
						defaultValue={website}
						placeholder="https://"
					/>
				</div>
				<FormActions>
					<Button type="submit" className="btn-press">
						Save contact
					</Button>
					{error ? <p className="text-sm text-[#8a3d32]">{error}</p> : null}
				</FormActions>
			</form>
		</section>
	);
}

export function ExperienceList({ bank }: { bank: Bank | null }) {
	const addRole = useServerFn(addRoleFn);
	const updateRole = useServerFn(updateRoleFn);
	const removeRole = useServerFn(deleteRoleFn);
	const addEvidence = useServerFn(addEvidenceFn);
	const updateEvidence = useServerFn(updateEvidenceFn);
	const removeEvidence = useServerFn(deleteEvidenceFn);
	const refresh = useRefresh();
	const [error, setError] = useState<string | null>(null);

	return (
		<section className="island-shell rounded-2xl p-5">
			<p className="island-kicker">Experience</p>
			<p className="mt-2 mb-4 text-sm text-[var(--ink-2)]">
				Dates are YYYY-MM. Facts you add here are attested and confirmed.
			</p>

			<div className="grid gap-6">
				{(bank?.roles ?? []).map((role) => (
					<article
						key={role.id}
						className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-2)] p-4"
					>
						<form
							className="field-grid"
							onSubmit={async (event) => {
								event.preventDefault();
								const form = readForm(event);
								try {
									setError(null);
									await updateRole({
										data: {
											id: role.id,
											employer: str(form, "employer"),
											title: str(form, "title"),
											location: str(form, "location"),
											startDate: str(form, "startDate"),
											endDate: str(form, "endDate"),
											register: str(form, "register") as typeof role.register,
										},
									});
									await refresh();
								} catch (cause) {
									setError(
										cause instanceof Error
											? cause.message
											: "Could not update role.",
									);
								}
							}}
						>
							<div className="grid gap-3 sm:grid-cols-2">
								<TextField
									label="Title"
									name="title"
									defaultValue={role.title}
									required
								/>
								<TextField
									label="Employer"
									name="employer"
									defaultValue={role.employer}
									required
								/>
							</div>
							<div className="grid gap-3 sm:grid-cols-4">
								<TextField
									label="Start"
									name="startDate"
									defaultValue={role.startDate}
									placeholder="2022-01"
									required
								/>
								<TextField
									label="End"
									name="endDate"
									defaultValue={role.endDate ?? ""}
									placeholder="blank = present"
								/>
								<TextField
									label="Location"
									name="location"
									defaultValue={role.location}
								/>
								<NativeSelect
									label="Company size"
									name="register"
									defaultValue={role.register}
								>
									<option value="startup">Startup</option>
									<option value="mid">Mid-market</option>
									<option value="enterprise">Enterprise</option>
								</NativeSelect>
							</div>
							<FormActions>
								<Button type="submit" size="sm" className="btn-press">
									Update role
								</Button>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									onClick={async () => {
										if (!confirm("Delete this role and its facts?")) return;
										await removeRole({ data: { id: role.id } });
										await refresh();
									}}
								>
									Delete
								</Button>
							</FormActions>
						</form>

						<div className="mt-4 grid gap-3">
							{role.evidence.map((item) => (
								<form
									key={item.id}
									className="field-grid rounded-lg border border-[var(--hairline)] p-3"
									onSubmit={async (event) => {
										event.preventDefault();
										const form = readForm(event);
										try {
											setError(null);
											await updateEvidence({
												data: {
													id: item.id,
													action: str(form, "action"),
													object: str(form, "object"),
													method: str(form, "method"),
													constraint: str(form, "constraint"),
													metric: str(form, "metric"),
													baseline: str(form, "baseline"),
													unit: str(form, "unit"),
													direction: (str(form, "direction") || undefined) as
														| "up"
														| "down"
														| undefined,
													skills: str(form, "skills"),
													voiceNote: str(form, "voiceNote"),
													confirmed: form.get("confirmed") === "on",
												},
											});
											await refresh();
										} catch (cause) {
											setError(
												cause instanceof Error
													? cause.message
													: "Could not update evidence.",
											);
										}
									}}
								>
									<div className="grid gap-3 sm:grid-cols-2">
										<TextField
											label="Action"
											name="action"
											defaultValue={item.action}
											required
										/>
										<TextField
											label="Object"
											name="object"
											defaultValue={item.object}
											required
										/>
									</div>
									<TextField
										label="Tools / methods"
										name="method"
										defaultValue={item.method.join(", ")}
										placeholder="Airflow, dbt"
									/>
									<TextField
										label="Constraint"
										name="constraint"
										defaultValue={item.constraint}
									/>
									<div className="grid gap-3 sm:grid-cols-4">
										<TextField
											label="Metric"
											name="metric"
											defaultValue={item.result?.metric?.toString()}
										/>
										<TextField
											label="Baseline"
											name="baseline"
											defaultValue={item.result?.baseline?.toString()}
										/>
										<TextField
											label="Unit"
											name="unit"
											defaultValue={item.result?.unit}
											placeholder="%, hours"
										/>
										<NativeSelect
											label="Direction"
											name="direction"
											defaultValue={item.result?.direction}
										>
											<option value="">—</option>
											<option value="up">Up</option>
											<option value="down">Down</option>
										</NativeSelect>
									</div>
									<TextField
										label="Skills shown here"
										name="skills"
										defaultValue={item.skills.join(", ")}
									/>
									<AreaField
										label="Talking point"
										name="voiceNote"
										defaultValue={item.voiceNote}
									/>
									<label className="flex items-center gap-2 text-sm">
										<input
											type="checkbox"
											name="confirmed"
											defaultChecked={item.confirmed}
										/>
										Confirmed — I can defend this line
									</label>
									<FormActions>
										<Button type="submit" size="sm" className="btn-press">
											Update evidence
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											onClick={async () => {
												await removeEvidence({ data: { id: item.id } });
												await refresh();
											}}
										>
											Remove
										</Button>
									</FormActions>
								</form>
							))}

							<form
								className="field-grid rounded-lg bg-[var(--surface-2)] p-3"
								onSubmit={async (event) => {
									event.preventDefault();
									const form = readForm(event);
									try {
										setError(null);
										await addEvidence({
											data: {
												roleId: role.id,
												action: str(form, "action"),
												object: str(form, "object"),
												method: str(form, "method"),
												constraint: str(form, "constraint"),
												metric: str(form, "metric"),
												baseline: str(form, "baseline"),
												unit: str(form, "unit"),
												direction: (str(form, "direction") || undefined) as
													| "up"
													| "down"
													| undefined,
												skills: str(form, "skills"),
												voiceNote: str(form, "voiceNote"),
												confirmed: true,
											},
										});
										event.currentTarget.reset();
										await refresh();
									} catch (cause) {
										setError(
											cause instanceof Error
												? cause.message
												: "Could not add evidence.",
										);
									}
								}}
							>
								<p className="field-label">New evidence</p>
								<div className="grid gap-3 sm:grid-cols-2">
									<TextField
										label="Action"
										name="action"
										placeholder="Built"
										required
									/>
									<TextField
										label="Object"
										name="object"
										placeholder="the billing pipeline"
										required
									/>
								</div>
								<TextField
									label="Tools / methods"
									name="method"
									placeholder="Stripe, Postgres"
								/>
								<TextField
									label="Constraint"
									name="constraint"
									placeholder="4-person team"
								/>
								<div className="grid gap-3 sm:grid-cols-4">
									<TextField label="Metric" name="metric" />
									<TextField label="Baseline" name="baseline" />
									<TextField label="Unit" name="unit" />
									<NativeSelect label="Direction" name="direction">
										<option value="">—</option>
										<option value="up">Up</option>
										<option value="down">Down</option>
									</NativeSelect>
								</div>
								<TextField
									label="Skills shown here"
									name="skills"
									placeholder="Postgres, Stripe"
								/>
								<AreaField label="Talking point" name="voiceNote" />
								<FormActions>
									<Button type="submit" size="sm" className="btn-press">
										Add evidence
									</Button>
								</FormActions>
							</form>
						</div>
					</article>
				))}

				<form
					className="field-grid rounded-xl border border-dashed border-[var(--hairline)] p-4"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = readForm(event);
						try {
							setError(null);
							await addRole({
								data: {
									employer: str(form, "employer"),
									title: str(form, "title"),
									location: str(form, "location"),
									startDate: str(form, "startDate"),
									endDate: str(form, "endDate"),
									register: str(form, "register") as
										| "startup"
										| "mid"
										| "enterprise",
								},
							});
							event.currentTarget.reset();
							await refresh();
						} catch (cause) {
							setError(
								cause instanceof Error ? cause.message : "Could not add role.",
							);
						}
					}}
				>
					<p className="field-label">New role</p>
					<div className="grid gap-3 sm:grid-cols-2">
						<TextField label="Title" name="title" required />
						<TextField label="Employer" name="employer" required />
					</div>
					<div className="grid gap-3 sm:grid-cols-4">
						<TextField
							label="Start"
							name="startDate"
							placeholder="2022-01"
							required
						/>
						<TextField
							label="End"
							name="endDate"
							placeholder="blank = present"
						/>
						<TextField label="Location" name="location" />
						<NativeSelect
							label="Company size"
							name="register"
							defaultValue="startup"
						>
							<option value="startup">Startup</option>
							<option value="mid">Mid-market</option>
							<option value="enterprise">Enterprise</option>
						</NativeSelect>
					</div>
					<FormActions>
						<Button type="submit" className="btn-press">
							Add role
						</Button>
					</FormActions>
				</form>
			</div>
			{error ? <p className="mt-3 text-sm text-[#8a3d32]">{error}</p> : null}
		</section>
	);
}

export function ExtraLists({ bank }: { bank: Bank | null }) {
	const addEducation = useServerFn(addEducationFn);
	const removeEducation = useServerFn(deleteEducationFn);
	const addCertification = useServerFn(addCertificationFn);
	const removeCertification = useServerFn(deleteCertificationFn);
	const addSkill = useServerFn(addSkillFn);
	const removeSkill = useServerFn(deleteSkillFn);
	const refresh = useRefresh();

	return (
		<div className="grid gap-4">
			<section className="island-shell rounded-2xl p-5">
				<p className="island-kicker">Education</p>
				<ul className="mt-3 mb-4 grid gap-2 p-0">
					{(bank?.education ?? []).map((item) => (
						<li
							key={item.id}
							className="flex items-center justify-between gap-3 text-sm"
						>
							<span>
								{[item.degree, item.field, item.institution]
									.filter(Boolean)
									.join(", ")}
							</span>
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={async () => {
									await removeEducation({ data: { id: item.id } });
									await refresh();
								}}
							>
								Remove
							</Button>
						</li>
					))}
				</ul>
				<form
					className="field-grid"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = readForm(event);
						await addEducation({
							data: {
								institution: str(form, "institution"),
								degree: str(form, "degree"),
								field: str(form, "field"),
								startDate: str(form, "startDate"),
								endDate: str(form, "endDate"),
							},
						});
						event.currentTarget.reset();
						await refresh();
					}}
				>
					<TextField label="Institution" name="institution" required />
					<div className="grid gap-3 sm:grid-cols-2">
						<TextField label="Degree" name="degree" />
						<TextField label="Field" name="field" />
					</div>
					<div className="grid gap-3 sm:grid-cols-2">
						<TextField label="Start" name="startDate" placeholder="2016-09" />
						<TextField label="End" name="endDate" placeholder="2020-05" />
					</div>
					<FormActions>
						<Button type="submit" size="sm" className="btn-press">
							Add education
						</Button>
					</FormActions>
				</form>
			</section>

			<section className="island-shell rounded-2xl p-5">
				<p className="island-kicker">Certifications</p>
				<ul className="mt-3 mb-4 grid gap-2 p-0">
					{(bank?.certifications ?? []).map((item) => (
						<li
							key={item.id}
							className="flex items-center justify-between gap-3 text-sm"
						>
							<span>
								{[item.name, item.issuer, item.date].filter(Boolean).join(", ")}
							</span>
							<Button
								type="button"
								size="sm"
								variant="ghost"
								onClick={async () => {
									await removeCertification({ data: { id: item.id } });
									await refresh();
								}}
							>
								Remove
							</Button>
						</li>
					))}
				</ul>
				<form
					className="field-grid"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = readForm(event);
						await addCertification({
							data: {
								name: str(form, "name"),
								issuer: str(form, "issuer"),
								date: str(form, "date"),
								url: str(form, "url"),
							},
						});
						event.currentTarget.reset();
						await refresh();
					}}
				>
					<TextField label="Name" name="name" required />
					<div className="grid gap-3 sm:grid-cols-3">
						<TextField label="Issuer" name="issuer" />
						<TextField label="Date" name="date" placeholder="2024-06" />
						<TextField label="URL" name="url" type="url" />
					</div>
					<FormActions>
						<Button type="submit" size="sm" className="btn-press">
							Add certification
						</Button>
					</FormActions>
				</form>
			</section>

			<section className="island-shell rounded-2xl p-5">
				<p className="island-kicker">Skills</p>
				<ul className="mt-3 mb-4 flex flex-wrap gap-2 p-0">
					{(bank?.skills ?? []).map((item) => (
						<li
							key={item.id}
							className="flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface-2)] px-3 py-1 text-sm"
						>
							{item.name}
							<button
								type="button"
								className="text-[var(--ink-2)]"
								onClick={async () => {
									await removeSkill({ data: { id: item.id } });
									await refresh();
								}}
							>
								×
							</button>
						</li>
					))}
				</ul>
				<form
					className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = readForm(event);
						await addSkill({
							data: {
								name: str(form, "name"),
								group: str(form, "group") as
									| "technical"
									| "tools"
									| "methodologies"
									| "languages",
							},
						});
						event.currentTarget.reset();
						await refresh();
					}}
				>
					<Field label="Skill">
						<input
							name="name"
							required
							className="h-9 w-full rounded-md border border-input bg-[var(--surface-2)] px-3 text-sm"
						/>
					</Field>
					<NativeSelect label="Group" name="group" defaultValue="technical">
						<option value="technical">Technical</option>
						<option value="tools">Tools</option>
						<option value="methodologies">Methods</option>
						<option value="languages">Languages</option>
					</NativeSelect>
					<div className="flex items-end">
						<Button type="submit" size="sm" className="btn-press">
							Add
						</Button>
					</div>
				</form>
			</section>
		</div>
	);
}
