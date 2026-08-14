import { createFileRoute, Link } from "@tanstack/react-router";

import { SiteHeader } from "#/components/site-header";
import { Button } from "#/components/ui/button";
import { getSessionFn } from "#/server/functions";

export const Route = createFileRoute("/")({
	loader: () => getSessionFn(),
	component: Home,
});

function Home() {
	const session = Route.useLoaderData();

	return (
		<>
			<SiteHeader />
			<main className="page-wrap py-20">
				<h1 className="mt-4 max-w-2xl text-[32px] leading-[1.05] font-semibold tracking-[-0.038em]">
					Facts first. Then the resume.
				</h1>
				<p className="mt-5 max-w-xl text-lg text-[var(--ink-2)]">
					A parser-safe page compiled from facts you attested — not a chatbot
					rewrite.
				</p>
				<div className="mt-8 flex flex-wrap gap-3">
					{session ? (
						<Button asChild className="btn-press">
							<Link to="/profile">Open profile</Link>
						</Button>
					) : (
						<>
							<Button asChild className="btn-press">
								<Link to="/sign-up">Create account</Link>
							</Button>
							<Button asChild variant="secondary" className="btn-press">
								<Link to="/sign-in">Sign in</Link>
							</Button>
						</>
					)}
				</div>
			</main>
		</>
	);
}
