import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

function loadEnvFile(name: string) {
	try {
		const text = readFileSync(resolve(process.cwd(), name), "utf8");
		for (const line of text.split("\n")) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith("#")) continue;
			const eq = trimmed.indexOf("=");
			if (eq < 0) continue;
			const key = trimmed.slice(0, eq);
			let value = trimmed.slice(eq + 1);
			if (
				(value.startsWith('"') && value.endsWith('"')) ||
				(value.startsWith("'") && value.endsWith("'"))
			) {
				value = value.slice(1, -1).replaceAll('\\"', '"');
			}
			process.env[key] = value;
		}
	} catch {
		// optional file
	}
}

loadEnvFile(".env");
loadEnvFile(".env.local");

function read(name: string) {
	return process.env[name] || import.meta.env[name];
}

export const env = createEnv({
	server: {
		SERVER_URL: z.string().url().optional(),
		DATABASE_URL: z.string().min(1),
		BETTER_AUTH_SECRET: z.string().min(16),
		BETTER_AUTH_URL: z.string().url(),
		OPENROUTER_API_KEY: z.string().min(1).optional(),
		OPENROUTER_MODEL: z.string().min(1).optional(),
	},

	clientPrefix: "VITE_",

	client: {
		VITE_APP_TITLE: z.string().min(1).optional(),
	},

	runtimeEnv: {
		SERVER_URL: read("SERVER_URL"),
		DATABASE_URL: read("DATABASE_URL"),
		BETTER_AUTH_SECRET: read("BETTER_AUTH_SECRET"),
		BETTER_AUTH_URL: read("BETTER_AUTH_URL"),
		OPENROUTER_API_KEY: read("OPENROUTER_API_KEY"),
		OPENROUTER_MODEL: read("OPENROUTER_MODEL"),
		VITE_APP_TITLE: import.meta.env.VITE_APP_TITLE,
	},

	emptyStringAsUndefined: true,
});
