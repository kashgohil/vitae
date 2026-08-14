// Inlines the dev server's compiled CSS + fonts so Quick Look renders the real thing.
const [src, out, width] = process.argv.slice(2);
let html = await Bun.file(src).text();

const cssRes = await fetch("http://localhost:3024/src/styles.css");
const mod = await cssRes.text();
// The dev server ships CSS as a JS module; pull the string literal back out.
const match = mod.match(/const __vite__css = "((?:[^"\\]|\\.)*)"/);
let css = match ? JSON.parse(`"${match[1]}"`) : "";

// Fonts are same-origin URLs Quick Look cannot fetch; inline the ones in use.
for (const file of ["ibm-plex-sans-variable", "source-serif-variable"]) {
	const buf = await Bun.file(`public/fonts/${file}.woff2`).arrayBuffer();
	const b64 = Buffer.from(buf).toString("base64");
	css = css.replaceAll(`/fonts/${file}.woff2`, `data:font/woff2;base64,${b64}`);
}

// Quick Look lays out at its own fixed viewport, so max-width media queries
// resolve against ~1025px no matter how large the capture is. Neutralise the
// ones that hide the preview column when we are shooting the wide layout.
if (process.env.WIDE === "1") {
	css = css.replaceAll("@media (max-width: 1099px)", "@media (max-width: 1px)");
	css = css.replaceAll("@media (max-width: 759px)", "@media (max-width: 1px)");
	// body hides overflow-x, which crops everything past Quick Look's viewport.
	// Quick Look's viewport is a fixed ~1024 CSS px and cannot be widened, so lay
	// the page out at the target width and scale it down to fit the capture.
	const scale = 1024 / Number(width);
	css += `\nbody{overflow-x:visible!important;width:${width}px;transform:scale(${scale});transform-origin:top left}\n`;
}

html = html.replace(/<link rel="stylesheet"[^>]*>/g, "");
html = html.replace(
	"</head>",
	`<style>${css}</style><style>html{width:${width}px}</style></head>`,
);
await Bun.write(out, html);
