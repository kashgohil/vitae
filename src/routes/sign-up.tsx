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

export const Route = createFileRoute("/sign-up")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		if (session) {
			throw redirect({ to: "/profile" });
		}
	},
	component: SignUpPage,
});

function SignUpPage() {
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);

	return (
		<>
			<SiteHeader />
			<main className="page-wrap py-16">
				<Card className="mx-auto max-w-md shadow-none">
					<CardHeader>
						<CardTitle className="text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
							Create account
						</CardTitle>
					</CardHeader>
					<CardContent>
						<form
							className="field-grid"
							onSubmit={async (event) => {
								event.preventDefault();
								const form = new FormData(event.currentTarget);
								const result = await authClient.signUp.email({
									name: String(form.get("name") ?? ""),
									email: String(form.get("email") ?? ""),
									password: String(form.get("password") ?? ""),
								});
								if (result.error) {
									setError(result.error.message ?? "Could not create account.");
									return;
								}
								await navigate({ to: "/profile" });
							}}
						>
							<TextField label="Name" name="name" required />
							<TextField label="Email" name="email" type="email" required />
							<TextField
								label="Password"
								name="password"
								type="password"
								required
							/>
							{error ? (
								<Alert variant="destructive">
									<AlertTitle>Could not create account</AlertTitle>
									<AlertDescription>
										{error} Use a different email or sign in if you already have
										one.
									</AlertDescription>
								</Alert>
							) : null}
							<Button type="submit" className="btn-press">
								Create account
							</Button>
						</form>
						<p className="mt-5 text-sm text-[var(--ink-2)]">
							Already have one?{" "}
							<Link to="/sign-in" className="underline">
								Sign in
							</Link>
						</p>
					</CardContent>
				</Card>
			</main>
		</>
	);
}
