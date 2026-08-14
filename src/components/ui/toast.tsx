import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";

import { cn } from "#/lib/utils.ts";

type ToastTone = "ok" | "warn" | "bad";

type ToastAction = {
	label: string;
	onClick: () => void;
};

type ToastInput = {
	tone: ToastTone;
	title: string;
	action?: ToastAction;
};

type ToastRecord = ToastInput & {
	id: number;
	exiting: boolean;
};

type ToastContextValue = {
	toast: (input: ToastInput) => number;
};

const DISMISS_MS = 10_000;
const EXIT_MS = 120;
const MAX_VISIBLE = 3;

const toneGlyph: Record<ToastTone, { glyph: string; className: string }> = {
	ok: { glyph: "✓", className: "text-[var(--ok)]" },
	warn: { glyph: "○", className: "text-[var(--warn)]" },
	bad: { glyph: "✕", className: "text-[var(--bad)]" },
};

const ToastContext = createContext<ToastContextValue | null>(null);

function prefersReducedMotion() {
	return (
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

function ToastProvider({ children }: { children: ReactNode }) {
	const [toasts, setToasts] = useState<ToastRecord[]>([]);
	const nextId = useRef(1);
	const timers = useRef(
		new Map<
			number,
			{
				timeoutId: number;
				remaining: number;
				startedAt: number;
				paused: boolean;
			}
		>(),
	);
	const dismissRef = useRef<(id: number) => void>(() => {});

	function clearTimer(id: number) {
		const timer = timers.current.get(id);
		if (!timer) return;
		window.clearTimeout(timer.timeoutId);
		timers.current.delete(id);
	}

	function startTimer(id: number, remaining: number) {
		const timeoutId = window.setTimeout(() => {
			dismissRef.current(id);
		}, remaining);
		timers.current.set(id, {
			timeoutId,
			remaining,
			startedAt: Date.now(),
			paused: false,
		});
	}

	function dismiss(id: number) {
		clearTimer(id);
		setToasts((current) => {
			const target = current.find((item) => item.id === id);
			if (!target || target.exiting) return current;
			return current.map((item) =>
				item.id === id ? { ...item, exiting: true } : item,
			);
		});
		const exitMs = prefersReducedMotion() ? 0 : EXIT_MS;
		window.setTimeout(() => {
			setToasts((current) => current.filter((item) => item.id !== id));
		}, exitMs);
	}

	dismissRef.current = dismiss;

	function toast(input: ToastInput) {
		const id = nextId.current++;
		setToasts((current) => {
			const active = current.filter((item) => !item.exiting);
			if (active.length >= MAX_VISIBLE) {
				const oldest = active[0];
				if (oldest) {
					queueMicrotask(() => dismiss(oldest.id));
				}
			}
			return [...current, { ...input, id, exiting: false }];
		});
		startTimer(id, DISMISS_MS);
		return id;
	}

	function pause(id: number) {
		const timer = timers.current.get(id);
		if (!timer || timer.paused) return;
		window.clearTimeout(timer.timeoutId);
		timer.remaining = Math.max(
			0,
			timer.remaining - (Date.now() - timer.startedAt),
		);
		timer.paused = true;
	}

	function resume(id: number) {
		const timer = timers.current.get(id);
		if (!timer || !timer.paused) return;
		startTimer(id, timer.remaining);
	}

	useEffect(() => {
		const timersMap = timers.current;
		return () => {
			for (const timer of timersMap.values()) {
				window.clearTimeout(timer.timeoutId);
			}
			timersMap.clear();
		};
	}, []);

	return (
		<ToastContext.Provider value={{ toast }}>
			{children}
			<div
				className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col justify-end gap-2"
				aria-live="polite"
				aria-relevant="additions"
			>
				{toasts.map((item) => (
					<ToastItem
						key={item.id}
						toast={item}
						onDismiss={() => dismiss(item.id)}
						onPause={() => pause(item.id)}
						onResume={() => resume(item.id)}
					/>
				))}
			</div>
		</ToastContext.Provider>
	);
}

function ToastItem({
	toast,
	onDismiss,
	onPause,
	onResume,
}: {
	toast: ToastRecord;
	onDismiss: () => void;
	onPause: () => void;
	onResume: () => void;
}) {
	const titleId = useId();
	const glyph = toneGlyph[toast.tone];

	return (
		<output
			aria-labelledby={titleId}
			className={cn(
				"pointer-events-auto flex items-center gap-[9px] rounded-[7px] border border-[var(--hairline-strong)] bg-[var(--raised)] px-[11px] py-2 text-[13px] leading-[1.5] text-[var(--ink)] not-italic shadow-[var(--shadow-1)]",
				toast.exiting ? "toast-exit" : "toast-enter",
			)}
			onMouseEnter={onPause}
			onMouseLeave={onResume}
			onFocus={onPause}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
					onResume();
				}
			}}
		>
			<span aria-hidden="true" className={glyph.className}>
				{glyph.glyph}
			</span>
			<span id={titleId} className="min-w-0 flex-1">
				{toast.title}
			</span>
			{toast.action ? (
				<button
					type="button"
					className="ml-auto shrink-0 bg-transparent text-[13px] font-medium text-[var(--brand)] outline-none focus-visible:[outline:2px_solid_var(--brand)] focus-visible:outline-offset-2"
					onClick={() => {
						toast.action?.onClick();
						onDismiss();
					}}
				>
					{toast.action.label}
				</button>
			) : null}
		</output>
	);
}

function useToast() {
	const context = useContext(ToastContext);
	if (!context) {
		throw new Error("useToast must be used within ToastProvider");
	}
	return context;
}

export { ToastProvider, useToast };
export type { ToastAction, ToastInput, ToastTone };
