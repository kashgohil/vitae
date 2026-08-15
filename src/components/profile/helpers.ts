import { useRouter } from "@tanstack/react-router";
import { z } from "zod";
import type { Evidence, Profile } from "#/shared";
import type { Bank } from "#/shared/compile";

export const profileSections = [
	"contact",
	"experience",
	"projects",
	"publications",
	"education",
	"certifications",
	"skills",
] as const;

export type ProfileSection = (typeof profileSections)[number];

export function isProfileSection(value: unknown): value is ProfileSection {
	return (
		typeof value === "string" &&
		(profileSections as readonly string[]).includes(value)
	);
}

export function contactComplete(profile: Profile | null | undefined) {
	return Boolean(profile?.fullName.trim() && profile.email.trim());
}

export function reviewCount(bank: Bank | null) {
	if (!bank) return 0;
	return bank.roles.reduce(
		(sum, role) => sum + role.evidence.filter((item) => !item.confirmed).length,
		0,
	);
}

export function factCount(bank: Bank | null) {
	if (!bank) return 0;
	return bank.roles.reduce((sum, role) => sum + role.evidence.length, 0);
}

export function factGaps(item: Evidence) {
	const missing: string[] = [];
	if (!item.action.trim()) missing.push("an action");
	if (!item.object.trim()) missing.push("an object");
	if (!item.confirmed) missing.push("confirmation");
	return missing;
}

export function factGapLine(item: Evidence) {
	const missing = factGaps(item);
	if (missing.length === 0) return null;
	if (missing.length === 1 && missing[0] === "confirmation") {
		return "Confirm this fact before it can appear on a page.";
	}
	if (missing[missing.length - 1] === "confirmation") {
		const fields = missing.slice(0, -1);
		return `Add ${joinList(fields)}, then confirm, before this fact can appear on a page.`;
	}
	return `Add ${joinList(missing)} before this fact can appear on a page.`;
}

function joinList(items: string[]) {
	if (items.length === 1) return items[0];
	if (items.length === 2) return `${items[0]} and ${items[1]}`;
	return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

const urlSchema = z.string().url();
const emailSchema = z.string().email();

export function isValidUrl(value: string) {
	return urlSchema.safeParse(value).success;
}

export function isValidEmail(value: string) {
	return emailSchema.safeParse(value).success;
}

export function useRefresh() {
	const router = useRouter();
	return () => router.invalidate();
}

export function focusFirstField(rootId: string) {
	requestAnimationFrame(() => {
		document
			.getElementById(rootId)
			?.querySelector<HTMLElement>("input, textarea, button, select")
			?.focus();
	});
}

export function linkedInFrom(profile: Profile | null | undefined) {
	return profile?.links.find((link) => /linkedin/i.test(link.label))?.url ?? "";
}

export function websiteFrom(profile: Profile | null | undefined) {
	return (
		profile?.links.find((link) => !/linkedin/i.test(link.label))?.url ?? ""
	);
}

export function toLinks(linkedin: string, website: string) {
	return [
		linkedin ? { label: "LinkedIn", url: linkedin } : null,
		website ? { label: "Website", url: website } : null,
	].filter(Boolean) as { label: string; url: string }[];
}
