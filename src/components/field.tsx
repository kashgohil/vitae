import type { ReactNode } from "react";

import {
	FieldDescription,
	FieldError,
	FieldLabel,
	Field as UiField,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";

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
