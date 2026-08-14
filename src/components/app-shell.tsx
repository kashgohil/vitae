import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { CommandPalette } from "#/components/command-palette";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useTheme } from "#/hooks/use-theme";
import { authClient } from "#/lib/auth-client";
import type { ThemeChoice } from "#/lib/theme";
import { cn } from "#/lib/utils";

const tabClass =
	"rounded-md px-2.5 py-1 text-[13px] font-medium tracking-[-0.006em] text-[var(--ink-2)] no-underline";
const tabActiveClass =
	"rounded-md px-2.5 py-1 text-[13px] font-medium tracking-[-0.006em] bg-[var(--surface-2)] text-[var(--ink)] no-underline";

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
	const { choice, setChoice } = useTheme();
	const email = session?.user.email ?? "";
	const name = session?.user.name;

	return (
		<div>
			<header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
				<div className="flex h-[42px] items-center gap-4 px-4">
					<Link to="/profile" className="flex items-center gap-2 no-underline">
						<span
							className="size-2 rounded-[2px] bg-[var(--brand)]"
							aria-hidden
						/>
						<span className="text-[13px] font-medium tracking-[-0.006em]">
							Vitae
						</span>
					</Link>
					<nav className="flex items-center gap-1">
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
					<div className="ml-auto flex items-center gap-3">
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
								<Button
									variant="ghost"
									size="icon"
									className="rounded-full"
									aria-label="Account menu"
								>
									<span
										className={cn(
											"flex size-7 items-center justify-center rounded-full",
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
								<DropdownMenuSub>
									<DropdownMenuSubTrigger>Theme</DropdownMenuSubTrigger>
									<DropdownMenuSubContent>
										<DropdownMenuRadioGroup
											value={choice}
											onValueChange={(value) => setChoice(value as ThemeChoice)}
										>
											<DropdownMenuRadioItem value="system">
												System
											</DropdownMenuRadioItem>
											<DropdownMenuRadioItem value="light">
												Light
											</DropdownMenuRadioItem>
											<DropdownMenuRadioItem value="dark">
												Dark
											</DropdownMenuRadioItem>
										</DropdownMenuRadioGroup>
									</DropdownMenuSubContent>
								</DropdownMenuSub>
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
