import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { CommandPalette } from "#/components/command-palette";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { authClient } from "#/lib/auth-client";
import { cn } from "#/lib/utils";

const tabClass = "app-tab";
/* activeProps.className is appended to className, not swapped for it. */
const tabActiveClass = "app-tab-on";

function initials(name?: string | null, email?: string | null) {
	const fromName = name
		?.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0])
		.join("");
	if (fromName) return fromName.toUpperCase();
	const local = email?.split("@")[0] ?? "?";
	return local.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
	const { data: session } = authClient.useSession();
	const email = session?.user.email ?? "";
	const name = session?.user.name;

	return (
		<div className="app-frame">
			<header className="app-bar">
				<div className="app-bar-inner grid grid-cols-[1fr_auto_1fr] items-center gap-5">
					<Link to="/profile" className="wordmark">
						<span className="wordmark-mark" aria-hidden />
						VITAE
					</Link>
					<nav className="segmented">
						{/*
						 * includeSearch defaults to true, so a plain /profile link stops
						 * matching the moment the URL carries ?section=… — and exact would
						 * drop the match on any child route. Neither belongs here: these
						 * tabs mark which section of the app you are in, nothing finer.
						 */}
						<Link
							to="/profile"
							className={tabClass}
							activeProps={{ className: tabActiveClass }}
							activeOptions={{ includeSearch: false }}
						>
							Profile
						</Link>
						<Link
							to="/applications"
							className={tabClass}
							activeProps={{ className: tabActiveClass }}
							activeOptions={{ includeSearch: false }}
						>
							Applications
						</Link>
					</nav>
					<div className="flex items-center justify-self-end gap-3">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="hidden text-[12px] text-[var(--ink-2)] sm:inline-flex"
							aria-label="Open command palette"
							aria-keyshortcuts="Meta+K Control+K"
							onClick={() => {
								window.dispatchEvent(new Event("vitae:open-palette"));
							}}
						>
							⌘K
						</Button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon" aria-label="Account menu">
									<span
										className={cn(
											"flex size-7 items-center justify-center",
											"bg-[var(--surface-2)] text-[11px] font-medium",
										)}
									>
										{initials(name, email)}
									</span>
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="min-w-52">
								<DropdownMenuLabel className="font-normal text-[var(--ink-2)]">
									{email || "Signed in"}
								</DropdownMenuLabel>
								<DropdownMenuSeparator />
								<DropdownMenuItem
									onSelect={() => {
										void authClient.signOut({
											fetchOptions: {
												onSuccess: () => window.location.assign("/"),
											},
										});
									}}
								>
									Sign out
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>
			</header>
			{children}
			<CommandPalette />
		</div>
	);
}
