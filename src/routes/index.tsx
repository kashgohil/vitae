import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "#/components/ui/button";
import { getSessionFn } from "#/server/functions";

export const Route = createFileRoute("/")({
	loader: () => getSessionFn(),
	component: Home,
});

function Home() {
	const session = Route.useLoaderData();

	return (
		<main className="page-wrap py-20">
			<p className="island-kicker rise-in">Vitae</p>
			<h1 className="display-title mt-4 max-w-2xl text-5xl leading-[1.05] font-medium">
				Evidence first. Then the resume.
			</h1>
			<p className="mt-5 max-w-xl text-lg text-[var(--sea-ink-soft)]">
				A parser-safe page compiled from facts you attested — not a chatbot
				rewrite.
			</p>
			<div className="mt-8 flex flex-wrap gap-3">
				{session ? (
					<Button asChild className="btn-press">
						<Link to="/app">Open the bank</Link>
					</Button>
				) : (
					<>
						<Button asChild className="btn-press">
							<Link to="/sign-up">Create account</Link>
						</Button>
						<Button asChild variant="outline" className="btn-press">
							<Link to="/sign-in">Sign in</Link>
						</Button>
					</>
				)}
			</div>
		</main>
	);
}
