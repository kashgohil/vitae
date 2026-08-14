import {
	BANNED_VERBS,
	BULLET_LENGTH_VARIANCE_MIN,
	MAX_JD_NGRAM,
} from "./constants/slop";
import type { SlopReport } from "./schema/audit";
import type { ResumeDocument } from "./schema/document";
import type { Evidence } from "./schema/evidence";

const ROUND = /\b(10|20|25|30|40|50|75|100)%\b/;

export function words(text: string) {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9+#.\s]/g, " ")
		.split(/\s+/)
		.filter(Boolean);
}

export function extractNumbers(text: string) {
	return [...text.matchAll(/\d+(?:\.\d+)?/g)].map((match) => match[0]);
}

export function ngrams(text: string, size: number) {
	const tokens = words(text);
	const grams: string[] = [];
	for (let i = 0; i <= tokens.length - size; i++) {
		grams.push(tokens.slice(i, i + size).join(" "));
	}
	return grams;
}

export function evidenceNumbers(evidence: Evidence) {
	const source = [
		evidence.action,
		evidence.object,
		evidence.constraint ?? "",
		...evidence.method,
		...evidence.skills,
		evidence.result ? String(evidence.result.metric) : "",
		evidence.result?.baseline !== undefined
			? String(evidence.result.baseline)
			: "",
	].join(" ");
	return new Set(extractNumbers(source));
}

export function evidenceTerms(evidence: Evidence) {
	return new Set(
		[...evidence.method, ...evidence.skills].map((term) => term.toLowerCase()),
	);
}

export function rewriteError(
	text: string,
	evidence: Evidence,
	jd: string,
): string | null {
	const lower = text.toLowerCase();
	for (const verb of BANNED_VERBS) {
		if (new RegExp(`\\b${verb}\\b`, "i").test(text)) {
			return `Banned verb: ${verb}`;
		}
	}
	for (const number of extractNumbers(text)) {
		if (!evidenceNumbers(evidence).has(number)) {
			return `Number ${number} is not in the attested evidence.`;
		}
	}
	for (const gram of ngrams(jd, MAX_JD_NGRAM)) {
		if (gram.length > 12 && lower.includes(gram)) {
			return `Mirrors the posting (${MAX_JD_NGRAM}+ words).`;
		}
	}
	return null;
}

export function lintDocument(doc: ResumeDocument, jd: string): SlopReport {
	const fingerprints: SlopReport["fingerprints"] = [];
	const missingTalkingPoints: string[] = [];

	for (const role of doc.experience) {
		const lengths = role.bullets.map((bullet) => bullet.text.length);
		if (lengths.length >= 3) {
			const min = Math.min(...lengths);
			const max = Math.max(...lengths);
			if (max - min < BULLET_LENGTH_VARIANCE_MIN) {
				fingerprints.push({
					kind: "uniform-length",
					detail: `${role.employer}: bullets are almost the same length.`,
				});
			}
		}
		const starts = role.bullets.map((bullet) =>
			words(bullet.text)[0] ? words(bullet.text)[0] : "",
		);
		const bannedHits = role.bullets.filter((bullet) =>
			BANNED_VERBS.some((verb) =>
				new RegExp(`\\b${verb}\\b`, "i").test(bullet.text),
			),
		);
		if (bannedHits.length > 0) {
			fingerprints.push({
				kind: "verb-stack",
				detail: `${role.employer}: ${bannedHits.length} banned resume-guide verb(s).`,
			});
		}
		if (new Set(starts.filter(Boolean)).size === 1 && starts.length >= 3) {
			fingerprints.push({
				kind: "semantic-flatness",
				detail: `${role.employer}: every bullet starts with “${starts[0]}”.`,
			});
		}
		for (const bullet of role.bullets) {
			if (ROUND.test(bullet.text) && !/\bfrom\b/i.test(bullet.text)) {
				fingerprints.push({
					kind: "round-metrics",
					detail: bullet.text,
				});
			}
			if (
				!/\d/.test(bullet.text) &&
				bullet.evidenceIds.length > 0 &&
				words(bullet.text).length < 8
			) {
				fingerprints.push({
					kind: "generic-outcome",
					detail: bullet.text,
				});
			}
			if (!bullet.talkingPoint?.trim()) {
				missingTalkingPoints.push(bullet.id);
			}
			if (
				ngrams(jd, MAX_JD_NGRAM).some(
					(gram) =>
						gram.length > 12 && bullet.text.toLowerCase().includes(gram),
				)
			) {
				fingerprints.push({
					kind: "jd-mirror",
					detail: bullet.text,
				});
			}
		}
	}

	return { fingerprints, missingTalkingPoints };
}
