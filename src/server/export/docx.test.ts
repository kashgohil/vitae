import { describe, expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { fixtureDocument } from "#/shared/paginate.test";
import { applyTemplate, TEMPLATE_ORDER } from "#/shared/templates";

import { renderDocx } from "./docx";

async function documentXml(bytes: Uint8Array): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "vitae-docx-"));
	const path = join(dir, "out.docx");
	await writeFile(path, bytes);
	const proc = Bun.spawn(["unzip", "-p", path, "word/document.xml"]);
	const xml = await new Response(proc.stdout).text();
	await proc.exited;
	return xml;
}

describe("renderDocx", () => {
	test("bullet paragraphs carry the selected face", async () => {
		const doc = fixtureDocument({ roles: 1, bullets: 2, bulletWords: 12 });
		const xml = await documentXml(await renderDocx(doc));
		expect(xml).toContain("Ada Lovelace");
		expect(xml).toContain('w:ascii="Times New Roman"');
		const sample = doc.experience[0]?.bullets[0]?.text
			.split(" ")
			.slice(0, 4)
			.join(" ");
		expect(sample).toBeTruthy();
		expect(xml).toContain(sample);
		const around = xml.indexOf(sample ?? "");
		const window = xml.slice(Math.max(0, around - 400), around + 80);
		expect(window).toContain('w:ascii="Times New Roman"');
	});

	test("each template writes a document that contains the name", async () => {
		const base = fixtureDocument({ roles: 2, bullets: 2, bulletWords: 10 });
		for (const template of TEMPLATE_ORDER) {
			const design = applyTemplate(base.design, template);
			const xml = await documentXml(await renderDocx({ ...base, design }));
			expect(xml).toContain("Ada Lovelace");
			expect(xml).toContain("Title 1");
		}
	});

	test("hidden sections stay out of the file", async () => {
		const base = fixtureDocument({ roles: 1, bullets: 1, bulletWords: 8 });
		const design = {
			...base.design,
			sections: ["experience", "skills"] as typeof base.design.sections,
		};
		const xml = await documentXml(await renderDocx({ ...base, design }));
		// Standard sets its labels in small capitals, which Word draws from the
		// label's own casing -- the file says "Experience", the page says caps.
		expect(xml).toContain("<w:smallCaps/>");
		expect(xml).toContain(">Experience<");
		expect(xml).toContain(">Skills<");
		expect(xml).not.toMatch(/>Education</i);
		expect(xml).not.toMatch(/>Certifications</i);
	});

	test("Editorial face names the face and a system fallback", async () => {
		const doc = fixtureDocument({
			roles: 1,
			bullets: 1,
			bulletWords: 8,
			face: "newsreader",
		});
		const xml = await documentXml(await renderDocx(doc));
		expect(xml).toContain('w:ascii="Newsreader"');
		expect(xml).toContain('w:cs="Georgia"');
	});

	test("Flattened editorial DOCX uses only the system face", async () => {
		const base = fixtureDocument({
			roles: 1,
			bullets: 1,
			bulletWords: 8,
			face: "newsreader",
		});
		const doc = {
			...base,
			design: {
				...base.design,
				typography: {
					...base.design.typography,
					docxFallback: "georgia" as const,
				},
			},
		};
		const xml = await documentXml(await renderDocx(doc));
		expect(xml).toContain('w:ascii="Georgia"');
		expect(xml).not.toContain('w:ascii="Newsreader"');
	});

	test("Arial names the Arial face on every run", async () => {
		const doc = fixtureDocument({
			roles: 1,
			bullets: 1,
			bulletWords: 8,
			face: "arial",
		});
		const xml = await documentXml(await renderDocx(doc));
		expect(xml).toContain('w:ascii="Arial"');
		expect(xml).not.toContain('w:ascii="Times New Roman"');
	});
});
