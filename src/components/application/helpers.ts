import { useRouter } from "@tanstack/react-router";

import type { Evidence } from "#/shared";
import type { Bank } from "#/shared/compile";
import { rewriteError } from "#/shared/lint";

export const applicationSections = [
	"requirements",
	"brief",
	"draft",
	"checks",
] as const;

export type ApplicationSection = (typeof applicationSections)[number];

export function isApplicationSection(
	value: unknown,
): value is ApplicationSection {
	return (
		typeof value === "string" &&
		(applicationSections as readonly string[]).includes(value)
	);
}

export function useRefresh() {
	const router = useRouter();
	return () => router.invalidate();
}

export function factLabel(id: string) {
	return id.slice(0, 8);
}

export function downloadBase64(filename: string, mime: string, base64: string) {
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const blob = new Blob([bytes], { type: mime });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	URL.revokeObjectURL(url);
}

export function evidenceById(bank: Bank | null) {
	return new Map(
		(bank?.roles ?? []).flatMap((role) =>
			role.evidence.map((item) => [item.id, { item, role }] as const),
		),
	);
}

export type RewriteKind =
	| "number"
	| "verb"
	| "mirror"
	| "no-evidence"
	| "unknown";

export type RewriteProblem = {
	kind: RewriteKind;
	title: string;
	body: string;
	span?: string;
};

export function lineProblem(
	text: string,
	evidence: Evidence | undefined,
	jd: string,
): RewriteProblem | null {
	if (!evidence) {
		return parseRewriteProblem("This line has no attested evidence.");
	}
	const message = rewriteError(text, evidence, jd);
	return message ? parseRewriteProblem(message) : null;
}

export function parseRewriteProblem(message: string): RewriteProblem {
	const number = /^Number (.+) is not in the attested evidence\.$/.exec(
		message,
	);
	if (number?.[1]) {
		return {
			kind: "number",
			span: number[1],
			title: `${number[1]} is not in this fact`,
			body: `Add ${number[1]} to the cited fact, or drop the claim. Vitae will not invent a metric.`,
		};
	}
	const verb = /^Banned verb: (.+)$/.exec(message);
	if (verb?.[1]) {
		return {
			kind: "verb",
			span: verb[1],
			title: `“${verb[1]}” is a flagged verb`,
			body: "Drop the claim or rewrite without the resume-guide verb.",
		};
	}
	if (message.startsWith("Mirrors the posting")) {
		return {
			kind: "mirror",
			title: "This line mirrors the posting",
			body: "Drop the copied phrase. Vitae will not paste the job description onto the page.",
		};
	}
	if (message === "This line has no attested evidence.") {
		return {
			kind: "no-evidence",
			title: "This line has no attested fact",
			body: "Add a fact in your profile before this line can be saved.",
		};
	}
	return {
		kind: "unknown",
		title: "This edit was refused",
		body: message,
	};
}

export function requirementCount(
	jobProfile: {
		requiredSkills: string[];
		preferredSkills: string[];
		hardFilters: { certifications: string[] };
	} | null,
) {
	if (!jobProfile) return 0;
	return (
		jobProfile.requiredSkills.length +
		jobProfile.preferredSkills.length +
		jobProfile.hardFilters.certifications.length
	);
}

export function draftLineCount(
	draft: { document: { experience: Array<{ bullets: unknown[] }> } } | null,
) {
	if (!draft) return 0;
	return draft.document.experience.reduce(
		(sum, role) => sum + role.bullets.length,
		0,
	);
}

export function failingCheckCount(
	checklist:
		| {
				parseOk: boolean;
				slopClear: boolean;
				requiredGaps: string[];
				gapsReviewed: boolean;
				talkingPointsComplete: boolean;
				canExport: boolean;
		  }
		| undefined,
) {
	if (!checklist) return 0;
	return [
		!checklist.parseOk,
		!checklist.slopClear,
		checklist.requiredGaps.length > 0 && !checklist.gapsReviewed,
		!checklist.talkingPointsComplete,
		!checklist.canExport,
	].filter(Boolean).length;
}

export function exportBlockers(checklist: {
	parseOk: boolean;
	slopClear: boolean;
	requiredGaps: string[];
	gapsReviewed: boolean;
}) {
	const blockers: string[] = [];
	if (!checklist.parseOk) blockers.push("ATS check is not clean");
	if (!checklist.slopClear) blockers.push("Language flags are blocking export");
	if (checklist.requiredGaps.length > 0 && !checklist.gapsReviewed) {
		blockers.push(
			`Required gaps need review (${checklist.requiredGaps.join(", ")})`,
		);
	}
	return blockers;
}

export function skillChip(
	status: "present" | "present-with-recency" | "missing",
) {
	if (status === "present-with-recency") {
		return { tone: "ok" as const, label: "Evidenced" };
	}
	if (status === "present") {
		return { tone: "warn" as const, label: "Partially evidenced" };
	}
	return { tone: "bad" as const, label: "Gap" };
}

export function formatUpdated(iso: string) {
	return new Date(iso).toLocaleDateString(undefined, {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}
