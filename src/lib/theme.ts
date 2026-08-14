export const THEME_STORAGE_KEY = "vitae-theme";

export type ThemeChoice = "system" | "light" | "dark";

export function isThemeChoice(value: string | null): value is ThemeChoice {
	return value === "system" || value === "light" || value === "dark";
}

export function readThemeChoice(): ThemeChoice {
	if (typeof window === "undefined") return "dark";
	const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
	return isThemeChoice(stored) ? stored : "dark";
}

export function resolveTheme(choice: ThemeChoice): "light" | "dark" {
	if (choice !== "system") return choice;
	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? "dark"
		: "light";
}

export function applyTheme(choice: ThemeChoice) {
	document.documentElement.setAttribute("data-theme", resolveTheme(choice));
}

export function persistTheme(choice: ThemeChoice) {
	window.localStorage.setItem(THEME_STORAGE_KEY, choice);
	applyTheme(choice);
}

export const themeBootstrapScript = `(()=>{try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var c=localStorage.getItem(k);if(c!=="system"&&c!=="light"&&c!=="dark")c="dark";var r=c==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):c;document.documentElement.setAttribute("data-theme",r)}catch(e){document.documentElement.setAttribute("data-theme","dark")}})()`;
