import { useEffect, useState } from "react";

import {
	applyTheme,
	persistTheme,
	readThemeChoice,
	type ThemeChoice,
} from "#/lib/theme";

export function ThemeSync() {
	useEffect(() => {
		applyTheme(readThemeChoice());
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => {
			if (readThemeChoice() === "system") applyTheme("system");
		};
		media.addEventListener("change", onChange);
		return () => media.removeEventListener("change", onChange);
	}, []);
	return null;
}

export function useTheme() {
	const [choice, setChoiceState] = useState<ThemeChoice>("dark");

	useEffect(() => {
		setChoiceState(readThemeChoice());
	}, []);

	function setChoice(next: ThemeChoice) {
		persistTheme(next);
		setChoiceState(next);
	}

	return { choice, setChoice };
}
