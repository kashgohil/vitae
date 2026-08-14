import { eq } from "drizzle-orm";
import { db } from "#/server/db";
import { jobs, profiles } from "#/server/db/schema/vitae";

const p = await db.query.profiles.findFirst({
	where: eq(profiles.userId, process.argv[2]),
});
if (!p) throw new Error("no profile");
const existing = await db.query.jobs.findFirst({ where: eq(jobs.profileId, p.id) });
if (existing) {
	console.log(existing.id);
	process.exit(0);
}
const id = crypto.randomUUID();
await db.insert(jobs).values({
	id,
	profileId: p.id,
	title: "Staff Platform Engineer",
	company: "Kestrel",
	rawJd: "We are looking for a staff platform engineer with Kubernetes experience.",
});
console.log(id);
process.exit(0);
