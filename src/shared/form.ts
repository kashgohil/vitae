import { z } from "zod";

import { yearMonthSchema } from "./schema/dates";

export const optionalText = z
	.string()
	.optional()
	.transform((value) => {
		const trimmed = value?.trim();
		return trimmed ? trimmed : undefined;
	});

export const optionalYearMonth = z
	.string()
	.optional()
	.transform((value) => {
		const trimmed = value?.trim();
		return trimmed ? trimmed : undefined;
	})
	.pipe(yearMonthSchema.optional());

export const commaList = z
	.string()
	.optional()
	.transform((value) =>
		(value ?? "")
			.split(",")
			.map((item) => item.trim())
			.filter(Boolean),
	);
