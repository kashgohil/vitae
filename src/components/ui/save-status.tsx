import { cn } from "#/lib/utils";

export type SaveStatusState = "idle" | "saving" | "saved" | "error";

export function SaveStatus({
	state,
	onRetry,
	className,
}: {
	state: SaveStatusState;
	onRetry?: () => void;
	className?: string;
}) {
	const label =
		state === "saving"
			? "Saving…"
			: state === "saved"
				? "Saved"
				: state === "error"
					? "Offline — retry"
					: "";
	const dot =
		state === "saving"
			? "bg-[var(--brand)]"
			: state === "saved"
				? "bg-[var(--ok)]"
				: state === "error"
					? "bg-[var(--bad)]"
					: "bg-transparent";

	return (
		<div
			className={cn(
				"flex h-6 min-w-[8.5rem] items-center gap-2 text-[12px] leading-[1.5]",
				state === "error" ? "text-[var(--bad)]" : "text-[var(--ink-2)]",
				className,
			)}
			aria-live="polite"
		>
			{state === "idle" ? null : (
				<>
					<span className={cn("size-[5px] shrink-0 rounded-full", dot)} />
					{state === "error" && onRetry ? (
						<button
							type="button"
							onClick={onRetry}
							className="text-left text-[12px] text-[var(--bad)]"
						>
							{label}
						</button>
					) : (
						<span>{label}</span>
					)}
				</>
			)}
		</div>
	);
}
