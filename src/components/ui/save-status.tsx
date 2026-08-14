import { type Density, Swatch } from "#/components/ui/mark";
import { cn } from "#/lib/utils";

export type SaveStatusState = "idle" | "saving" | "saved" | "error";

const densityFor: Record<Exclude<SaveStatusState, "idle">, Density> = {
	saving: "review",
	saved: "done",
	error: "gap",
};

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
	return (
		<div
			className={cn(
				"flex h-6 min-w-[8.5rem] items-center gap-2 text-[12px] leading-[1.5]",
				state === "error" ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-2)]",
				className,
			)}
			aria-live="polite"
		>
			{state === "idle" ? null : (
				<>
					<Swatch density={densityFor[state]} />
					{state === "error" && onRetry ? (
						<button
							type="button"
							onClick={onRetry}
							className="text-left text-[12px] font-semibold underline underline-offset-2"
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
