import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
} from "@tanstack/react-router";

import { getSessionFn } from "#/server/functions";

export const Route = createFileRoute("/app")({
	beforeLoad: async () => {
		const session = await getSessionFn();
		if (!session) {
			throw redirect({ to: "/sign-in" });
		}
	},
	component: AppLayout,
});

function AppLayout() {
	return (
		<div>
			<div className="page-wrap flex gap-4 pt-5 text-sm">
				<Link
					to="/app"
					activeOptions={{ exact: true }}
					className="nav-link"
					activeProps={{ className: "nav-link is-active" }}
				>
					Bank
				</Link>
				<Link
					to="/app/jobs"
					className="nav-link"
					activeProps={{ className: "nav-link is-active" }}
				>
					Jobs
				</Link>
				<Link
					to="/app/import"
					className="nav-link"
					activeProps={{ className: "nav-link is-active" }}
				>
					Import
				</Link>
			</div>
			<Outlet />
		</div>
	);
}
