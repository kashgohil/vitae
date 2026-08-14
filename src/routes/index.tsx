import { createFileRoute, Link } from "@tanstack/react-router";

import { SiteHeader } from "#/components/site-header";
import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";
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
			<main>
				<section className="page-wrap grid items-start gap-12 py-20 md:grid-cols-[minmax(0,1fr)_280px]">
					<div>
						<p className="m-0 text-[11px] font-semibold tracking-[0.13em] text-[var(--ink-2)] uppercase">
							A resume compiler
						</p>
						<h1 className="mt-4 max-w-2xl text-[46px] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
							Facts first. Then the resume.
						</h1>
						<p className="mt-4 max-w-[42ch] text-lg text-[var(--ink-2)]">
							A parser-safe page compiled from facts you attested — not a
							chatbot rewrite.
						</p>
						<div className="mt-8 flex flex-wrap gap-3">
							{session ? (
								<Button asChild size="lg">
									<Link to="/profile">Open profile</Link>
								</Button>
							) : (
								<>
									<Button asChild size="lg">
										<Link to="/sign-up">Create account</Link>
									</Button>
									<Button asChild size="lg" variant="secondary">
										<Link to="/sign-in">Sign in</Link>
									</Button>
								</>
							)}
						</div>
					</div>
					<SpecimenSheet />
				</section>

				<section className="border-y border-[var(--hairline)]">
					<div className="page-wrap grid md:grid-cols-3">
						{STEPS.map((step, index) => (
							<div
								key={step.title}
								className={cn(
									"px-6 py-7 first:pl-0 last:pr-0",
									index < STEPS.length - 1 &&
										"md:border-r md:border-[var(--hairline)]",
								)}
							>
								<p className="m-0 text-[11px] font-semibold tracking-[0.12em] uppercase">
									{step.eyebrow}
								</p>
								<h2 className="mt-2 mb-1 text-[15px] font-semibold">
									{step.title}
								</h2>
								<p className="m-0 text-[13px] leading-[1.5] text-[var(--ink-2)]">
									{step.body}
								</p>
							</div>
						))}
					</div>
				</section>
			</main>
		</>
	);
}

/*
 * The three steps are a real sequence -- you cannot brief against facts you
 * have not banked, or compile a page before the brief -- so they are numbered.
 */
const STEPS = [
	{
		eyebrow: "01 · Bank",
		title: "Attest the facts once",
		body: "Roles, dates, numbers, links. Each one confirmed by you and stored as a fact, not as prose.",
	},
	{
		eyebrow: "02 · Brief",
		title: "Read the posting",
		body: "Vitae extracts the requirements and matches them against what you have. What you lack stays a gap.",
	},
	{
		eyebrow: "03 · Compile",
		title: "Print the page",
		body: "The preview breaks pages exactly where the PDF does. What you see is the file you send.",
	},
];

/** A sheet of the real output, floating above the page like the preview does. */
function SpecimenSheet() {
	return (
		<div
			className="doc-face floating hidden p-5 shadow-[var(--lift-2)] md:block"
			aria-hidden
		>
			<p className="m-0 text-[17px] font-semibold tracking-[-0.01em]">
				Priya Raghavan
			</p>
			<p className="mt-1 mb-3 text-[9px] text-[var(--ink-2)]">
				priya@example.com · Bengaluru · github.com/praghavan
			</p>
			<p className="m-0 border-b border-[var(--ink)] pb-0.5 text-[8.5px] font-bold tracking-[0.16em] uppercase">
				Experience
			</p>
			<div className="mt-1.5 flex justify-between gap-2 text-[10px] font-semibold">
				<span>Senior Platform Engineer</span>
				<span className="tabular-nums font-normal text-[var(--ink-2)]">
					2021–2025
				</span>
			</div>
			<p className="mt-0.5 mb-0 text-[9.5px] text-[var(--ink-2)]">
				Helios Systems
			</p>
			<ul className="mt-1 mb-0 pl-3">
				<li className="text-[9.5px] leading-[1.42]">
					Cut deploy time from 22 minutes to 90 seconds across 40 services.
				</li>
				<li className="mt-0.5 text-[9.5px] leading-[1.42]">
					Ran the migration of 1.2 PB of event data with no read downtime.
				</li>
			</ul>
		</div>
	);
}
