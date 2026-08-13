import { getRequestHeaders } from "@tanstack/react-start/server";

import { auth } from "./auth";

export async function getSession() {
	return auth.api.getSession({
		headers: getRequestHeaders(),
	});
}

export async function requireUser() {
	const session = await getSession();
	if (!session?.user) {
		throw new Error("Unauthorized");
	}
	return session.user;
}
