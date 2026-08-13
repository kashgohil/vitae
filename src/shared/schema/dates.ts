import { z } from "zod";

/** Canonical resume date. Parsers and the document model use this only. */
export const yearMonthSchema = z
	.string()
	.regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export type YearMonth = z.infer<typeof yearMonthSchema>;
