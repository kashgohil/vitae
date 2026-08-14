import { StandardFonts } from "pdf-lib";

import type { ResumeFace } from "#/shared";

/** Universal-tier PDF sources. Times-Roman and Helvetica are Standard-14. */
export const STANDARD_PDF_FONTS: Partial<
	Record<ResumeFace, { regular: StandardFonts; bold: StandardFonts }>
> = {
	times: {
		regular: StandardFonts.TimesRoman,
		bold: StandardFonts.TimesRomanBold,
	},
	arial: {
		regular: StandardFonts.Helvetica,
		bold: StandardFonts.HelveticaBold,
	},
};
