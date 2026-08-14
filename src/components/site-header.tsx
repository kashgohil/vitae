import { Link } from "@tanstack/react-router";

import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";

export function SiteHeader() {
	const { data: session, isPending } = authClient.useSession();

	return (
		<header className="vitae-header">
			<div className="page-wrap vitae-header-inner">
				<Link
					to="/"
					className="display-title text-lg tracking-tight no-underline"
				>
					Vitae
				</Link>
				<nav className="flex items-center gap-3">
					{isPending ? (
						<span className="text-sm text-[var(--sea-ink-soft)]">…</span>
					) : session?.user ? (
						<>
							<Link to="/app" className="nav-link text-sm">
								Bank
							</Link>
							<Link to="/app/jobs" className="nav-link text-sm">
								Jobs
							</Link>
							<Link to="/app/import" className="nav-link text-sm">
								Import
							</Link>
							<span className="hidden text-sm text-[var(--sea-ink-soft)] sm:inline">
								{session.user.email}
							</span>
							<Button
								variant="outline"
								size="sm"
								className="btn-press"
								onClick={() => {
									void authClient.signOut({
										fetchOptions: {
											onSuccess: () => window.location.assign("/"),
										},
									});
								}}
							>
								Sign out
							</Button>
						</>
					) : (
						<>
							<Link to="/sign-in" className="nav-link text-sm">
								Sign in
							</Link>
							<Button asChild size="sm" className="btn-press">
								<Link to="/sign-up">Create account</Link>
							</Button>
						</>
					)}
				</nav>
			</div>
		</header>
	);
}
