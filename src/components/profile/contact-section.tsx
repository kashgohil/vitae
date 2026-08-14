import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Field } from "#/components/field";
import { Input } from "#/components/ui/input";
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
		<section className="grid gap-4">
			<div>
				<h1 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.03em]">
					Contact
				</h1>
				<p className="mt-1 text-[14px] text-[var(--ink-2)]">
					Name and email are required before anything else can be saved.
				</p>
			</div>
			<div className="field-grid">
				<Field label="Full name">
					<Input
						value={draft.fullName}
						onChange={(event) => patch({ fullName: event.target.value })}
						onBlur={() => void flush()}
						autoComplete="name"
					/>
				</Field>
				<Field label="Headline">
					<Input
						value={draft.headline}
						onChange={(event) => patch({ headline: event.target.value })}
						onBlur={() => void flush()}
						placeholder="Senior software engineer"
					/>
				</Field>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="Email">
						<Input
							type="email"
							value={draft.email}
							onChange={(event) => patch({ email: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="email"
						/>
					</Field>
					<Field label="Phone">
						<Input
							type="tel"
							value={draft.phone}
							onChange={(event) => patch({ phone: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="tel"
						/>
					</Field>
				</div>
				<div className="grid gap-3 sm:grid-cols-3">
					<Field label="City">
						<Input
							value={draft.city}
							onChange={(event) => patch({ city: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="address-level2"
						/>
					</Field>
					<Field label="Region">
						<Input
							value={draft.region}
							onChange={(event) => patch({ region: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="address-level1"
						/>
					</Field>
					<Field label="Country">
						<Input
							value={draft.country}
							onChange={(event) => patch({ country: event.target.value })}
							onBlur={() => void flush()}
							autoComplete="country-name"
						/>
					</Field>
				</div>
				<div className="grid gap-3 sm:grid-cols-2">
					<Field label="LinkedIn">
						<Input
							type="url"
							value={draft.linkedin}
							onChange={(event) => patch({ linkedin: event.target.value })}
							onBlur={() => void flush()}
							placeholder="https://"
						/>
					</Field>
					<Field label="Website">
						<Input
							type="url"
							value={draft.website}
							onChange={(event) => patch({ website: event.target.value })}
							onBlur={() => void flush()}
							placeholder="https://"
						/>
					</Field>
				</div>
			</div>
		</section>
	);
}
