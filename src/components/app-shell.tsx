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
const tabActiveClass = "app-tab app-tab-on";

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
		<div>
			<header className="app-bar">
				<div className="flex h-[42px] items-stretch gap-4 px-4">
					<Link
						to="/profile"
						className="flex items-center gap-2 self-center no-underline"
					>
						<span
							className="size-3 border border-[var(--ink)] bg-[var(--ink)] shadow-[2px_2px_0_var(--bevel-lo)]"
							aria-hidden
						/>
						<span className="text-[13px] font-semibold tracking-[0.02em]">
							VITAE
						</span>
					</Link>
					<nav className="flex items-end">
						<Link
							to="/profile"
							className={tabClass}
							activeProps={{ className: tabActiveClass }}
							activeOptions={{ exact: true }}
						>
							Profile
						</Link>
						<Link
							to="/applications"
							className={tabClass}
							activeProps={{ className: tabActiveClass }}
						>
							Applications
						</Link>
					</nav>
					<div className="ml-auto flex items-center gap-3 self-center">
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
