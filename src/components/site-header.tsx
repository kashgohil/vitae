import { Link } from "@tanstack/react-router";

import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";

export function SiteHeader() {
	const { data: session } = authClient.useSession();

	return (
		<header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
			<div className="page-wrap flex h-[42px] items-center justify-between">
				<Link to="/" className="flex items-center gap-2 no-underline">
					<span
						className="size-2 rounded-[2px] bg-[var(--brand)]"
						aria-hidden
					/>
					<span className="text-[13px] font-medium tracking-[-0.006em]">
						Vitae
					</span>
				</Link>
				<nav className="flex items-center gap-2">
					{session?.user ? (
						<Button asChild variant="ghost" size="sm">
							<Link to="/profile">Profile</Link>
						</Button>
					) : (
						<>
							<Button asChild variant="ghost" size="sm">
								<Link to="/sign-in">Sign in</Link>
							</Button>
							<Button asChild size="sm">
								<Link to="/sign-up">Create account</Link>
							</Button>
						</>
					)}
				</nav>
			</div>
		</header>
	);
}
