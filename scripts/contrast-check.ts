/** Contrast of ink tokens on every surface they sit on. Fails the process if body text is under 4.5:1. */

const dark = {
	ground: "#0b0c0e",
	surface: "#121419",
	"surface-2": "#171a20",
	raised: "#1e222a",
	ink: "#e9ebef",
	"ink-2": "#98a0ac",
	"ink-3": "#6b7280",
	"ink-4": "#4a505a",
};

const light = {
	ground: "#f6f7f8",
	surface: "#ffffff",
	"surface-2": "#eff1f4",
	raised: "#ffffff",
	ink: "#12151a",
	"ink-2": "#565d68",
	"ink-3": "#7c838e",
	"ink-4": "#9ba2ac",
};

const surfaces = ["ground", "surface", "surface-2", "raised"] as const;
const bodyInk = ["ink", "ink-2"] as const;

function channel(value: number) {
	const c = value / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
	const n = Number.parseInt(hex.slice(1), 16);
	const r = channel((n >> 16) & 255);
	const g = channel((n >> 8) & 255);
	const b = channel(n & 255);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string) {
	const a = luminance(foreground);
	const b = luminance(background);
	const hi = Math.max(a, b);
	const lo = Math.min(a, b);
	return (hi + 0.05) / (lo + 0.05);
}

function check(
	name: string,
	palette: typeof dark,
	failures: string[],
) {
	for (const ink of bodyInk) {
		for (const surface of surfaces) {
			const ratio = contrast(palette[ink], palette[surface]);
			const line = `${name} ${ink} on ${surface}: ${ratio.toFixed(2)}:1`;
			if (ratio < 4.5) failures.push(line);
			else console.log(`ok  ${line}`);
		}
	}
	for (const surface of surfaces) {
		const ratio = contrast(palette["ink-3"], palette[surface]);
		console.log(
			`${ratio >= 4.5 ? "ok " : "cap"} ${name} ink-3 on ${surface}: ${ratio.toFixed(2)}:1 (captions only)`,
		);
	}
}

const failures: string[] = [];
check("dark", dark, failures);
check("light", light, failures);

if (failures.length > 0) {
	console.error("\nContrast failures (need ≥ 4.5:1):");
	for (const line of failures) console.error(`  ${line}`);
	process.exit(1);
}

console.log("\nAll body-text ink tokens clear 4.5:1 on every surface.");
