import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { FormGroup, FormRow, FormRowSet, SubField } from "#/components/field";
import { Input } from "#/components/ui/input";
import { Mark } from "#/components/ui/mark";
import { useAutosave } from "#/hooks/use-autosave";
import { saveContactFn } from "#/server/functions";
import type { Profile } from "#/shared";
import { preferredPaperSize } from "#/shared/paper-size";

import {
	isValidEmail,
	isValidUrl,
	linkedInFrom,
	toLinks,
	useRefresh,
	websiteFrom,
} from "./helpers";

type ContactDraft = {
	fullName: string;
	headline: string;
	email: string;
	phone: string;
	city: string;
	region: string;
	country: string;
	linkedin: string;
	website: string;
};

function fromProfile(profile: Profile | null): ContactDraft {
	return {
		fullName: profile?.fullName ?? "",
		headline: profile?.headline ?? "",
		email: profile?.email ?? "",
		phone: profile?.phone ?? "",
		city: profile?.city ?? "",
		region: profile?.region ?? "",
		country: profile?.country ?? "",
		linkedin: linkedInFrom(profile),
		website: websiteFrom(profile),
	};
}

function contactReady(draft: ContactDraft) {
	if (!draft.fullName.trim()) return false;
	if (!isValidEmail(draft.email.trim())) return false;
	if (draft.linkedin.trim() && !isValidUrl(draft.linkedin.trim())) return false;
	if (draft.website.trim() && !isValidUrl(draft.website.trim())) return false;
	return true;
}

export function ContactSection({ profile }: { profile: Profile | null }) {
	const save = useServerFn(saveContactFn);
	const refresh = useRefresh();
	const [draft, setDraft] = useState(() => fromProfile(profile));

	const { flush } = useAutosave({
		value: draft,
		ready: contactReady,
		commit: async (next) => {
			await save({
				data: {
					fullName: next.fullName,
					headline: next.headline,
					email: next.email,
					phone: next.phone,
					city: next.city,
					region: next.region,
					country: next.country,
					links: toLinks(next.linkedin.trim(), next.website.trim()),
					paperSize: preferredPaperSize(),
				},
			});
			await refresh();
		},
	});

	function patch(partial: Partial<ContactDraft>) {
		setDraft((current) => ({ ...current, ...partial }));
	}

	return (
		<section className="editor-sheet">
			<div className="editor-head">
				<div>
					<h1>Contact</h1>
					<p>Name and email are required before anything else can be saved.</p>
				</div>
				<Mark density={contactReady(draft) ? "done" : "review"}>
					{contactReady(draft) ? "Complete" : "Name and email needed"}
				</Mark>
			</div>

			<FormGroup label="Identity">
				<FormRow label="Full name" size="lg">
					{(id) => (
						<Input
							id={id}
							value={draft.fullName}
							onChange={(event) => patch({ fullName: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="name"
						/>
					)}
				</FormRow>
				<FormRow label="Headline" size="lg">
					{(id) => (
						<Input
							id={id}
							value={draft.headline}
							onChange={(event) => patch({ headline: event.target.value })}
							onBlur={() => void flush()}
							placeholder="Senior software engineer"
						/>
					)}
				</FormRow>
			</FormGroup>

			<FormGroup label="Reaching you">
				<FormRowSet label="Email & phone">
					<SubField label="Email" size="lg">
						{(id) => (
							<Input
								id={id}
								type="email"
								value={draft.email}
								onChange={(event) => patch({ email: event.target.value })}
								onBlur={() => void flush()}
								autoComplete="email"
							/>
						)}
					</SubField>
					<SubField label="Phone" size="md">
						{(id) => (
							<Input
								id={id}
								type="tel"
								value={draft.phone}
								onChange={(event) => patch({ phone: event.target.value })}
								onBlur={() => void flush()}
								autoComplete="tel"
							/>
						)}
					</SubField>
				</FormRowSet>
				<FormRowSet label="Location">
					<SubField label="City" size="md">
						{(id) => (
							<Input
								id={id}
								value={draft.city}
								onChange={(event) => patch({ city: event.target.value })}
								onBlur={() => void flush()}
								autoComplete="address-level2"
							/>
						)}
					</SubField>
					<SubField label="Region" size="md">
						{(id) => (
							<Input
								id={id}
								value={draft.region}
								onChange={(event) => patch({ region: event.target.value })}
								onBlur={() => void flush()}
								autoComplete="address-level1"
							/>
						)}
					</SubField>
					<SubField label="Country" size="sm">
						{(id) => (
							<Input
								id={id}
								value={draft.country}
								onChange={(event) => patch({ country: event.target.value })}
								onBlur={() => void flush()}
								autoComplete="country-name"
							/>
						)}
					</SubField>
				</FormRowSet>
			</FormGroup>

			<FormGroup label="Links">
				<FormRow label="LinkedIn">
					{(id) => (
						<Input
							id={id}
							type="url"
							value={draft.linkedin}
							onChange={(event) => patch({ linkedin: event.target.value })}
							onBlur={() => void flush()}
							placeholder="https://"
						/>
					)}
				</FormRow>
				<FormRow label="Website">
					{(id) => (
						<Input
							id={id}
							type="url"
							value={draft.website}
							onChange={(event) => patch({ website: event.target.value })}
							onBlur={() => void flush()}
							placeholder="https://"
						/>
					)}
				</FormRow>
			</FormGroup>
		</section>
	);
}
