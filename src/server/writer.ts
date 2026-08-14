import { z } from "zod";

import type { Evidence } from "#/shared";
import { compileEvidenceBullet } from "#/shared/compile";
import { rewriteError } from "#/shared/lint";

import { completeJson, openRouterConfigured } from "./openrouter";

const rewriteSchema = {
	type: "object",
	additionalProperties: false,
	required: ["text"],
	properties: {
		text: { type: "string" },
	},
} as const;

export async function maybeRewriteBullet(
	evidence: Evidence,
	jd: string,
): Promise<string> {
	const fallback = compileEvidenceBullet(evidence);
	if (!openRouterConfigured()) return fallback;

	try {
		const result = await completeJson({
			system:
				"Rewrite one resume bullet from the attested facts only. Do not add tools, numbers, employers, or outcomes that are not in the facts. Do not copy more than four consecutive words from the job description. Do not use spearheaded, leveraged, orchestrated, championed, utilized, facilitated, pioneered, or synergized. Prefer built, shipped, cut, ran, wrote, fixed, replaced. Return a single sentence.",
			user: JSON.stringify({
				facts: {
					action: evidence.action,
					object: evidence.object,
					method: evidence.method,
					constraint: evidence.constraint,
					result: evidence.result,
					skills: evidence.skills,
				},
				jobExcerpt: jd.slice(0, 2500),
			}),
			schemaName: "bullet",
			schema: rewriteSchema,
			parse: (value) => z.object({ text: z.string().min(1) }).parse(value),
		});
		const error = rewriteError(result.text, evidence, jd);
		return error ? fallback : result.text.trim();
	} catch {
		return fallback;
	}
}
