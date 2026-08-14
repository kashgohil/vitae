import {
	createFileRoute,
	Link,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { useState } from "react";

import { TextField } from "#/components/field";
import { SiteHeader } from "#/components/site-header";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { authClient } from "#/lib/auth-client";
import { getSessionFn } from "#/server/functions";

export const Route = createFileRoute("/sign-in")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		if (session) {
			throw redirect({ to: "/profile" });
		}
	},
	component: SignInPage,
});

function SignInPage() {
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);

	return (
		<>
			<SiteHeader />
			<main className="page-wrap py-16">
				<Card className="mx-auto max-w-md shadow-none">
					<CardHeader>
						<CardTitle className="text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
							Sign in
						</CardTitle>
					</CardHeader>
					<CardContent>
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
								await navigate({ to: "/profile" });
							}}
						>
							<TextField label="Email" name="email" type="email" required />
							<TextField
								label="Password"
								name="password"
								type="password"
								required
							/>
							{error ? (
								<Alert variant="destructive">
									<AlertTitle>Could not sign in</AlertTitle>
									<AlertDescription>
										{error} Check the email and password, then try again.
									</AlertDescription>
								</Alert>
							) : null}
							<Button type="submit" className="btn-press">
								Sign in
							</Button>
						</form>
						<p className="mt-5 text-sm text-[var(--ink-2)]">
							No account?{" "}
							<Link to="/sign-up" className="underline">
								Create one
							</Link>
						</p>
					</CardContent>
				</Card>
			</main>
		</>
	);
}
