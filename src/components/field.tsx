import type { ReactNode } from "react";

import {
	FieldDescription,
	FieldError,
	FieldLabel,
	Field as UiField,
} from "#/components/ui/field";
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
		<UiField data-invalid={error ? true : undefined} className={className}>
			<FieldLabel>{label}</FieldLabel>
			{children}
			{help ? <FieldDescription>{help}</FieldDescription> : null}
			{error ? <FieldError>{error}</FieldError> : null}
		</UiField>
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
				className={cn(
					"h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30",
				)}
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
