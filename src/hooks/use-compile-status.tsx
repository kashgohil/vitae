import { createContext, type ReactNode, useContext, useState } from "react";

const CompileStatusContext = createContext<{
	compiling: boolean;
	setCompiling: (next: boolean) => void;
}>({
	compiling: false,
	setCompiling: () => {},
});

export function CompileStatusProvider({ children }: { children: ReactNode }) {
	const [compiling, setCompiling] = useState(false);
	return (
		<CompileStatusContext value={{ compiling, setCompiling }}>
			{children}
		</CompileStatusContext>
	);
}

export function useCompileStatus() {
	return useContext(CompileStatusContext);
}
