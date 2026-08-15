/** Contrast of ink tokens on every surface they sit on. Fails the process if body text is under 4.5:1. */

/* One palette — Bureau is light-only. Keep these in step with :root in src/styles.css. */
const palette = {
	ground: "#ffffff",
	surface: "#ffffff",
	chrome: "#e4e4e4",
	"chrome-2": "#cfcfcf",
	ink: "#000000",
	"ink-2": "#444444",
	"ink-3": "#767676",
	"ink-4": "#9b9b9b",
	danger: "#b3261e",
	paper: "#ffffff",
	"paper-link": "#0b3d91",
};

const surfaces = ["ground", "surface", "chrome", "chrome-2"] as const;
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

const failures: string[] = [];

type Token = keyof typeof palette;

function mustClear(foreground: Token, background: Token) {
	const ratio = contrast(palette[foreground], palette[background]);
	const line = `${foreground} on ${background}: ${ratio.toFixed(2)}:1`;
	if (ratio < 4.5) failures.push(line);
	else console.log(`ok  ${line}`);
}

for (const ink of bodyInk) {
	for (const surface of surfaces) {
		mustClear(ink, surface);
	}
}

/* --danger is the one hue in the product, and it only ever labels a destructive
   action — so it has to clear AA as text on paper and as a fill under paper. */
mustClear("danger", "paper");
mustClear("paper", "danger");

/* The one hue the page itself carries, on the one surface it is ever set on.
   It is read as body text -- an email address, a link label -- so it clears AA
   like body text does, and it is printed, so it stays deep rather than bright. */
mustClear("paper-link", "paper");

for (const surface of surfaces) {
	const ratio = contrast(palette["ink-3"], palette[surface]);
	console.log(
		`${ratio >= 4.5 ? "ok " : "cap"} ink-3 on ${surface}: ${ratio.toFixed(2)}:1 (captions only)`,
	);
}

if (failures.length > 0) {
	console.error("\nContrast failures (need ≥ 4.5:1):");
	for (const line of failures) console.error(`  ${line}`);
	process.exit(1);
}

console.log("\nAll body-text ink tokens clear 4.5:1 on every surface.");
