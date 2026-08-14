import {
	CircleCheckIcon,
	InfoIcon,
	Loader2Icon,
	OctagonXIcon,
	TriangleAlertIcon,
} from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function useHtmlTheme(): ToasterProps["theme"] {
	const [theme, setTheme] = useState<ToasterProps["theme"]>("dark");

	useEffect(() => {
		const root = document.documentElement;
		const sync = () => {
			setTheme(root.dataset.theme === "light" ? "light" : "dark");
		};
		sync();
		const observer = new MutationObserver(sync);
		observer.observe(root, {
			attributes: true,
			attributeFilter: ["data-theme"],
		});
		return () => observer.disconnect();
	}, []);

	return theme;
}

const Toaster = ({ ...props }: ToasterProps) => {
	const theme = useHtmlTheme();

	return (
		<Sonner
			theme={theme}
			className="toaster group"
			position="bottom-right"
			duration={10_000}
			visibleToasts={3}
			icons={{
				success: <CircleCheckIcon className="size-4" />,
				info: <InfoIcon className="size-4" />,
				warning: <TriangleAlertIcon className="size-4" />,
				error: <OctagonXIcon className="size-4" />,
				loading: <Loader2Icon className="size-4 animate-spin" />,
			}}
			style={
				{
					"--normal-bg": "var(--popover)",
					"--normal-text": "var(--popover-foreground)",
					"--normal-border": "var(--border)",
					"--border-radius": "var(--radius)",
				} as CSSProperties
			}
			{...props}
		/>
	);
};

export { Toaster };
