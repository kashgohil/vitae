import { env } from "#/env";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export function openRouterConfigured() {
	return Boolean(env.OPENROUTER_API_KEY);
}

export async function completeJson<T>(input: {
	system: string;
	user: string;
	schemaName: string;
	schema: Record<string, unknown>;
	parse: (value: unknown) => T;
}): Promise<T> {
	if (!env.OPENROUTER_API_KEY) {
		throw new Error("Set OPENROUTER_API_KEY to analyze a job description.");
	}

	const model = env.OPENROUTER_MODEL ?? "openai/gpt-4o-mini";
	const response = await fetch(OPENROUTER_URL, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
			"Content-Type": "application/json",
			"HTTP-Referer": env.BETTER_AUTH_URL,
			"X-Title": "Vitae",
		},
		body: JSON.stringify({
			model,
			temperature: 0.2,
			messages: [
				{ role: "system", content: input.system },
				{ role: "user", content: input.user },
			],
			response_format: {
				type: "json_schema",
				json_schema: {
					name: input.schemaName,
					strict: true,
					schema: input.schema,
				},
			},
		}),
	});

	if (!response.ok) {
		const detail = await response.text();
		throw new Error(`OpenRouter ${response.status}: ${detail.slice(0, 280)}`);
	}

	const payload = (await response.json()) as {
		choices?: Array<{ message?: { content?: string } }>;
	};
	const content = payload.choices?.[0]?.message?.content;
	if (!content) throw new Error("OpenRouter returned an empty response.");
	return input.parse(JSON.parse(content));
}
