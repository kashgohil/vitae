import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { ResumeFace } from "#/shared";
import { faceEntry } from "#/shared/faces";

const FILES = {
	"georgia-regular": new URL("./georgia-regular.ttf", import.meta.url),
	"georgia-bold": new URL("./georgia-bold.ttf", import.meta.url),
	"cambria-regular": new URL("./cambria-regular.ttf", import.meta.url),
	"cambria-bold": new URL("./cambria-bold.ttf", import.meta.url),
	"calibri-regular": new URL("./calibri-regular.ttf", import.meta.url),
	"calibri-bold": new URL("./calibri-bold.ttf", import.meta.url),
	"verdana-regular": new URL("./verdana-regular.ttf", import.meta.url),
	"verdana-bold": new URL("./verdana-bold.ttf", import.meta.url),
	"source-serif-regular": new URL(
		"./source-serif-regular.ttf",
		import.meta.url,
	),
	"source-serif-bold": new URL("./source-serif-bold.ttf", import.meta.url),
	"eb-garamond-regular": new URL("./eb-garamond-regular.ttf", import.meta.url),
	"eb-garamond-bold": new URL("./eb-garamond-bold.ttf", import.meta.url),
	"newsreader-regular": new URL("./newsreader-regular.ttf", import.meta.url),
	"newsreader-bold": new URL("./newsreader-bold.ttf", import.meta.url),
	"ibm-plex-sans-regular": new URL(
		"./ibm-plex-sans-regular.ttf",
		import.meta.url,
	),
	"ibm-plex-sans-bold": new URL("./ibm-plex-sans-bold.ttf", import.meta.url),
	"inter-regular": new URL("./inter-regular.ttf", import.meta.url),
	"inter-bold": new URL("./inter-bold.ttf", import.meta.url),
} as const;

const byteCache = new Map<string, Uint8Array>();

function readCached(url: URL): Uint8Array {
	const key = url.href;
	const hit = byteCache.get(key);
	if (hit) return hit;
	const bytes = new Uint8Array(readFileSync(fileURLToPath(url)));
	byteCache.set(key, bytes);
	return bytes;
}

export function loadFaceBytes(
	face: ResumeFace,
): { regular: Uint8Array; bold: Uint8Array } | null {
	if (faceEntry(face).pdfKind !== "file") return null;
	const regular = FILES[`${face}-regular` as keyof typeof FILES];
	const bold = FILES[`${face}-bold` as keyof typeof FILES];
	if (!regular || !bold) {
		throw new Error(`Missing TTF files for face "${face}"`);
	}
	return {
		regular: readCached(regular),
		bold: readCached(bold),
	};
}
