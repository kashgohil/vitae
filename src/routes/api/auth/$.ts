import { createFileRoute } from "@tanstack/react-router";

import { auth } from "#/server/auth";

function handleAuth({ request }: { request: Request }) {
	return auth.handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
	// Start compiles `server.handlers`; this CLI's router types omit the key.
	...({
		server: {
			handlers: {
				GET: handleAuth,
				POST: handleAuth,
			},
		},
	} as object),
});
