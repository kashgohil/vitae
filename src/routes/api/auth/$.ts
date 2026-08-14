import { createFileRoute } from "@tanstack/react-router";

import { auth } from "#/server/auth";

function handleAuth({ request }: { request: Request }) {
	return auth.handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
	// `server` must stay a literal property: Start's plugin strips it (and the
	// server-only imports it pulls in) from the client bundle by static analysis.
	// Spreading or casting it hides the key, leaking `#/server/auth` into the
	// browser, where `node:fs` throws and hydration dies.
	// @ts-expect-error this CLI's router types omit the key.
	server: {
		handlers: {
			GET: handleAuth,
			POST: handleAuth,
		},
	},
});
