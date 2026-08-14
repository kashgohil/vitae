import { Link } from "@tanstack/react-router";

import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";

export function SiteHeader() {
	const { data: session } = authClient.useSession();

	return (
		<header className="app-bar">
			<div className="app-bar-inner page-wrap flex items-center justify-between px-0">
				<Link to="/" className="wordmark">
					<span className="wordmark-mark" aria-hidden />
					VITAE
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
