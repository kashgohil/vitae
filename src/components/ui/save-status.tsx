import { cn } from "#/lib/utils.ts";

type SaveState = "idle" | "saving" | "saved" | "error";

function SaveStatus({
	state,
	onRetry,
	className,
}: {
	state: SaveState;
	onRetry?: () => void;
	className?: string;
}) {
	return (
		<div
			data-slot="save-status"
			data-state={state}
			className={cn(
				"inline-flex h-8 min-w-[9.75rem] items-center gap-[7px] text-[13px] leading-[1.5]",
				className,
			)}
			aria-live="polite"
			aria-atomic="true"
		>
			{state === "idle" ? (
				<span className="sr-only">Idle</span>
			) : state === "saving" ? (
				<>
					<span
						aria-hidden="true"
						className="size-[5px] shrink-0 rounded-full bg-[var(--brand)]"
					/>
					<span className="text-[var(--brand)]">Saving…</span>
				</>
			) : state === "saved" ? (
				<>
					<span
						aria-hidden="true"
						className="size-[5px] shrink-0 rounded-full bg-[var(--ok)]"
					/>
					<span className="text-[var(--ok)]">Saved</span>
				</>
			) : (
				<button
					type="button"
					onClick={onRetry}
					className="inline-flex items-center gap-[7px] bg-transparent text-[var(--bad)] outline-none focus-visible:[outline:2px_solid_var(--brand)] focus-visible:outline-offset-2"
				>
					<span
						aria-hidden="true"
						className="size-[5px] shrink-0 rounded-full bg-[var(--bad)]"
					/>
					Offline — retry
				</button>
			)}
		</div>
	);
}

export { SaveStatus };
export type { SaveState };
