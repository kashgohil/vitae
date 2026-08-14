import type { ReactNode } from "react";

import { controlChrome } from "#/components/ui/control";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";
import { cn } from "#/lib/utils";

export function Field({
	label,
	help,
	error,
	children,
	className,
}: {
	label: string;
	help?: string;
	error?: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("block", className)}>
			<span className="field-label">{label}</span>
			{children}
			{help ? (
				<p className="mt-1 mb-0 text-[12px] leading-[1.5] text-[var(--ink-3)]">
					{help}
				</p>
			) : null}
			{error ? (
				<p
					className="mt-1 mb-0 text-[12px] leading-[1.5] text-[var(--bad)]"
					role="alert"
				>
					{error}
				</p>
			) : null}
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
	help,
	error,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	type?: string;
	required?: boolean;
	placeholder?: string;
	help?: string;
	error?: string;
}) {
	return (
		<Field label={label} help={help} error={error}>
			<Input
				name={name}
				type={type}
				defaultValue={defaultValue}
				required={required}
				placeholder={placeholder}
				aria-invalid={error ? true : undefined}
			/>
		</Field>
	);
}

export function AreaField({
	label,
	name,
	defaultValue,
	placeholder,
	help,
	error,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	placeholder?: string;
	help?: string;
	error?: string;
}) {
	return (
		<Field label={label} help={help} error={error}>
			<Textarea
				name={name}
				defaultValue={defaultValue}
				placeholder={placeholder}
				aria-invalid={error ? true : undefined}
			/>
		</Field>
	);
}

export function NativeSelect({
	label,
	name,
	defaultValue,
	children,
	help,
	error,
}: {
	label: string;
	name: string;
	defaultValue?: string;
	children: ReactNode;
	help?: string;
	error?: string;
}) {
	return (
		<Field label={label} help={help} error={error}>
			<select
				name={name}
				defaultValue={defaultValue}
				aria-invalid={error ? true : undefined}
				className={cn(controlChrome, "h-8")}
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
