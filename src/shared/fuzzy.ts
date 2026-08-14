/** Case-insensitive subsequence / substring score. Higher is better; 0 is no match. */
export function fuzzyScore(query: string, text: string): number {
	const q = query.trim().toLowerCase();
	const t = text.toLowerCase();
	if (!q) return 1;
	if (t === q) return 100;
	const index = t.indexOf(q);
	if (index === 0) return 80 - Math.min(t.length - q.length, 20);
	if (index > 0) return 50 - Math.min(index, 20);
	let qi = 0;
	let gaps = 0;
	let last = -1;
	for (let i = 0; i < t.length && qi < q.length; i++) {
		if (t[i] !== q[qi]) continue;
		if (last >= 0) gaps += i - last - 1;
		last = i;
		qi++;
	}
	if (qi < q.length) return 0;
	return Math.max(1, 30 - gaps);
}

export function fuzzyFilter<T>(
	query: string,
	items: T[],
	textOf: (item: T) => string,
): T[] {
	if (!query.trim()) return items;
	return items
		.map((item) => ({ item, score: fuzzyScore(query, textOf(item)) }))
		.filter((entry) => entry.score > 0)
		.sort((a, b) => b.score - a.score)
		.map((entry) => entry.item);
}
