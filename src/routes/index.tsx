import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	return (
		<div className="page-wrap py-16">
			<p className="island-kicker">Vitae</p>
			<h1 className="display-title mt-3 text-4xl font-medium">
				Evidence first. Then the resume.
			</h1>
			<p className="mt-4 max-w-xl text-lg text-[var(--sea-ink-soft)]">
				Master profile and job versions land next. The bank is the source of
				truth — nothing is written that the user has not attested.
			</p>
		</div>
	);
}
