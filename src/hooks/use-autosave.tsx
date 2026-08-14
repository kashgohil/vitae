import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

type Source = {
	state: SaveState;
	retry?: () => void;
};

type SaveStatusApi = {
	state: SaveState;
	retry?: () => void;
	report: (id: string, state: SaveState, retry?: () => void) => void;
	clear: (id: string) => void;
};

const SaveStatusContext = createContext<SaveStatusApi | null>(null);

function rollup(sources: Map<string, Source>): {
	state: SaveState;
	retry?: () => void;
} {
	const values = [...sources.values()];
	const errored = values.find((item) => item.state === "error");
	if (errored) return { state: "error", retry: errored.retry };
	if (values.some((item) => item.state === "saving"))
		return { state: "saving" };
	if (values.some((item) => item.state === "saved")) return { state: "saved" };
	return { state: "idle" };
}

export function SaveStatusProvider({ children }: { children: ReactNode }) {
	const sources = useRef(new Map<string, Source>());
	const [snapshot, setSnapshot] = useState<{
		state: SaveState;
		retry?: () => void;
	}>({ state: "idle" });

	function publish() {
		setSnapshot(rollup(sources.current));
	}

	const api: SaveStatusApi = {
		state: snapshot.state,
		retry: snapshot.retry,
		report(id, state, retry) {
			sources.current.set(id, { state, retry });
			publish();
		},
		clear(id) {
			if (!sources.current.has(id)) return;
			sources.current.delete(id);
			publish();
		},
	};

	return (
		<SaveStatusContext.Provider value={api}>
			{children}
		</SaveStatusContext.Provider>
	);
}

export function useSaveStatus() {
	const ctx = useContext(SaveStatusContext);
	if (!ctx) {
		throw new Error("useSaveStatus must be used within SaveStatusProvider");
	}
	return ctx;
}

export function useAutosave<T>({
	value,
	commit,
	ready,
}: {
	value: T;
	commit: (value: T) => Promise<void>;
	ready?: (value: T) => boolean;
}) {
	const id = useId();
	const status = useContext(SaveStatusContext);
	const statusRef = useRef(status);
	const valueRef = useRef(value);
	const commitRef = useRef(commit);
	const readyRef = useRef(ready);
	const lastSent = useRef(JSON.stringify(value));
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const inflight = useRef(false);
	const queued = useRef(false);
	const first = useRef(true);

	statusRef.current = status;
	valueRef.current = value;
	commitRef.current = commit;
	readyRef.current = ready;

	async function flush() {
		if (timer.current) {
			clearTimeout(timer.current);
			timer.current = null;
		}
		if (inflight.current) {
			queued.current = true;
			return;
		}
		const next = valueRef.current;
		const serialized = JSON.stringify(next);
		if (serialized === lastSent.current) return;
		if (readyRef.current && !readyRef.current(next)) return;

		inflight.current = true;
		statusRef.current?.report(id, "saving");
		try {
			await commitRef.current(next);
			lastSent.current = serialized;
			inflight.current = false;
			if (queued.current) {
				queued.current = false;
				await flush();
				return;
			}
			statusRef.current?.report(id, "saved");
		} catch {
			inflight.current = false;
			statusRef.current?.report(id, "error", () => {
				void flush();
			});
		}
	}

	const flushRef = useRef(flush);
	flushRef.current = flush;

	useEffect(() => {
		if (first.current) {
			first.current = false;
			lastSent.current = JSON.stringify(value);
			return;
		}
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			void flushRef.current();
		}, 600);
		return () => {
			if (timer.current) clearTimeout(timer.current);
		};
	}, [value]);

	useEffect(() => {
		function onOnline() {
			void flushRef.current();
		}
		window.addEventListener("online", onOnline);
		return () => window.removeEventListener("online", onOnline);
	}, []);

	useEffect(() => {
		return () => {
			statusRef.current?.clear(id);
		};
	}, [id]);

	return { flush };
}
