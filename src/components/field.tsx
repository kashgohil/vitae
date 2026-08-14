import type { ReactNode } from "react";

import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { cn } from "#/lib/utils";

export function Field({
	label,
	children,
	className,
}: {
	label: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("block", className)}>
			<span className="field-label">{label}</span>
			{children}
		</div>
	);
}

export function TextField({
	label,
	name,
	defaultValue,
	type = "text",
	required,
	placeholder,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	type?: string;
	required?: boolean;
	placeholder?: string;
}) {
	return (
		<Field label={label}>
			<Input
				name={name}
				type={type}
				defaultValue={defaultValue}
				required={required}
				placeholder={placeholder}
				className="bg-[var(--surface-2)]"
			/>
		</Field>
	);
}

export function AreaField({
	label,
	name,
	defaultValue,
	placeholder,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	placeholder?: string;
}) {
	return (
		<Field label={label}>
			<Textarea
				name={name}
				defaultValue={defaultValue}
				placeholder={placeholder}
				className="bg-[var(--surface-2)]"
			/>
		</Field>
	);
}

export function NativeSelect({
	label,
	name,
	defaultValue,
	children,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	children: ReactNode;
}) {
	return (
		<Field label={label}>
			<select
				name={name}
				defaultValue={defaultValue}
				className="h-9 w-full rounded-md border border-input bg-[var(--surface-2)] px-3 text-sm"
			>
				{children}
			</select>
		</Field>
	);
}

export function FormActions({ children }: { children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center gap-2 pt-1">{children}</div>
	);
}
