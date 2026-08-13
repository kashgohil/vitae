export const BANNED_VERBS = [
	"spearheaded",
	"leveraged",
	"orchestrated",
	"championed",
	"utilized",
	"facilitated",
	"pioneered",
	"synergized",
] as const;

export const PREFERRED_VERBS = [
	"built",
	"shipped",
	"cut",
	"ran",
	"wrote",
	"fixed",
	"replaced",
] as const;

/** Reject a role when every bullet length is within this many characters. */
export const BULLET_LENGTH_VARIANCE_MIN = 8;

/** Consecutive words copied from the job description before it is a mirror. */
export const MAX_JD_NGRAM = 5;

export const MAX_SKILLS_USED_PER_ROLE = 6;
