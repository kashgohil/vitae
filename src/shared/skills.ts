export type AcronymPair = { full: string; short: string };

function fold(value: string) {
	return value.toLowerCase().replace(/[^a-z0-9+#]/g, "");
}

/** Tech aliases. Each row is one skill. */
const GROUPS: string[][] = [
	["javascript", "js", "ecmascript"],
	["typescript", "ts"],
	["python", "py"],
	["golang", "go"],
	["csharp", "c#"],
	["cplusplus", "c++", "cpp"],
	["postgresql", "postgres", "psql"],
	["mongodb", "mongo"],
	["elasticsearch", "opensearch"],
	["kubernetes", "k8s"],
	["docker"],
	["amazonwebservices", "aws"],
	["googlecloud", "gcp", "googlecloudplatform"],
	["microsoftazure", "azure"],
	["nodejs", "node"],
	["reactjs", "react"],
	["nextjs", "next"],
	["vuejs", "vue"],
	["cicd", "continuousintegration", "continuousdelivery"],
	["searchengineoptimization", "seo"],
	["searchenginemarketing", "sem"],
	["machinelearning", "ml"],
	["artificialintelligence", "ai"],
	["naturallanguageprocessing", "nlp"],
	["userinterface", "ui"],
	["userexperience", "ux"],
	["rest", "restful", "restapi"],
	["graphql"],
	["terraform", "tf"],
	["githubactions"],
	["gitlabci"],
];

const GROUP_BY_KEY = new Map<string, string[]>();
for (const group of GROUPS) {
	for (const key of group) {
		GROUP_BY_KEY.set(key, group);
	}
}

function parenParts(term: string) {
	const match = term.match(/^(.+?)\s*\(([^)]+)\)$/);
	if (!match?.[1] || !match[2]) return [] as string[];
	return [match[1], match[2]];
}

export function skillKeys(term: string, pairs: AcronymPair[] = []): string[] {
	const seeds = [term, ...parenParts(term)];
	const keys = new Set<string>();
	for (const seed of seeds) {
		const folded = fold(seed);
		if (folded) keys.add(folded);
		const group = GROUP_BY_KEY.get(folded);
		if (group) {
			for (const item of group) keys.add(item);
		}
	}
	for (const pair of pairs) {
		const full = fold(pair.full);
		const short = fold(pair.short);
		if (keys.has(full) || keys.has(short)) {
			if (full) keys.add(full);
			if (short) keys.add(short);
		}
	}
	return [...keys];
}

export function skillsMatch(
	left: string,
	right: string,
	pairs: AcronymPair[] = [],
): boolean {
	const rightKeys = new Set(skillKeys(right, pairs));
	return skillKeys(left, pairs).some((key) => rightKeys.has(key));
}

function tokens(text: string) {
	return text
		.toLowerCase()
		.split(/[^a-z0-9+#]+/)
		.filter(Boolean);
}

function textIndex(text: string): Set<string> {
	const parts = tokens(text);
	const index = new Set<string>(parts);
	for (let i = 0; i < parts.length; i++) {
		index.add(parts[i] ?? "");
		if (parts[i + 1]) index.add(`${parts[i]}${parts[i + 1]}`);
		if (parts[i + 1] && parts[i + 2]) {
			index.add(`${parts[i]}${parts[i + 1]}${parts[i + 2]}`);
		}
	}
	index.delete("");
	return index;
}

export function skillMentioned(
	text: string,
	term: string,
	pairs: AcronymPair[] = [],
): boolean {
	const index = textIndex(text);
	return skillKeys(term, pairs).some((key) => index.has(key));
}

export function findMatchingTerm(
	haystack: string[],
	needle: string,
	pairs: AcronymPair[] = [],
): string | undefined {
	return haystack.find((item) => skillsMatch(item, needle, pairs));
}
