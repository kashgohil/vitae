import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useState } from "react";

import { TextField } from "#/components/field";
import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";
import { getSessionFn } from "#/server/functions";

export const Route = createFileRoute("/sign-in")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		if (session) {
			throw redirect({ to: "/app" });
		}
	},
	component: SignInPage,
});

function SignInPage() {
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);

	return (
		<main className="page-wrap py-16">
			<div className="island-shell mx-auto max-w-md rounded-2xl p-6">
				<p className="island-kicker">Account</p>
				<h1 className="display-title mt-3 mb-6 text-3xl">Sign in</h1>
				<form
					className="field-grid"
					onSubmit={async (event) => {
						event.preventDefault();
						const form = new FormData(event.currentTarget);
						const result = await authClient.signIn.email({
							email: String(form.get("email") ?? ""),
							password: String(form.get("password") ?? ""),
						});
						if (result.error) {
							setError(result.error.message ?? "Could not sign in.");
							return;
						}
						await navigate({ to: "/app" });
					}}
				>
					<TextField label="Email" name="email" type="email" required />
					<TextField
						label="Password"
						name="password"
						type="password"
						required
					/>
					{error ? <p className="text-sm text-[#8a3d32]">{error}</p> : null}
					<Button type="submit" className="btn-press">
						Sign in
					</Button>
				</form>
				<p className="mt-5 text-sm text-[var(--sea-ink-soft)]">
					No account?{" "}
					<Link to="/sign-up" className="underline">
						Create one
					</Link>
				</p>
			</div>
		</main>
	);
}
