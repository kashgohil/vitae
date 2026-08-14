// Local design harness only: gives the throwaway account enough data to render.
import { eq } from "drizzle-orm";
import { db } from "#/server/db";
import { profiles, roles } from "#/server/db/schema/vitae";

const userId = process.argv[2];
const existing = await db.query.profiles.findFirst({
	where: eq(profiles.userId, userId),
});
const profileId = existing?.id ?? crypto.randomUUID();

const values = {
	fullName: "Kashyap Gohil",
	headline: "Senior Software Engineer II",
	email: "kashyapgohil2199@gmail.com",
	phone: "9727216771",
	city: "Pune",
	region: "Maharashtra",
	country: "India",
	links: [
		{ label: "LinkedIn", url: "https://www.linkedin.com/in/kashyap-gohil-5190a7128/" },
		{ label: "Website", url: "https://kashoverflow.com" },
	],
};

if (existing) {
	await db.update(profiles).set(values).where(eq(profiles.id, profileId));
} else {
	await db.insert(profiles).values({ id: profileId, userId, ...values });
}

const hasRole = await db.query.roles.findFirst({
	where: eq(roles.profileId, profileId),
});
if (!hasRole) {
	await db.insert(roles).values({
		id: crypto.randomUUID(),
		profileId,
		title: "Senior Software Engineer II",
		employer: "Helios Systems",
		startDate: "2020-09",
		location: "Pune",
		register: "mid",
	});
}

console.log("seeded", profileId);
process.exit(0);
