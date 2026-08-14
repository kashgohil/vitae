import { type ReactNode, useId } from "react";

import {
	FieldDescription,
	FieldError,
	FieldLabel,
	Field as UiField,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Textarea } from "#/components/ui/textarea";

/**
 * A row of a printed form: the label sits in the left margin and the control is
 * only as wide as what it holds. `size` is about the value, not the layout — a
 * phone number does not need the same box as a URL.
 */
export function FormRow({
	label,
	size = "full",
	note,
	children,
}: {
	label: string;
	size?: "sm" | "md" | "lg" | "full";
	note?: string;
	children: (props: { id: string }) => ReactNode;
}) {
	const id = useId();
	return (
		<div className="frow">
			<label htmlFor={id}>{label}</label>
			<div
				className="frow-field"
				data-size={size === "full" ? undefined : size}
			>
				{children({ id })}
			</div>
			{note ? <p className="frow-note">{note}</p> : null}
		</div>
	);
}

export function FormGroup({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<section className="form-group">
			<span className="label">{label}</span>
			<div className="form-rows">{children}</div>
		</section>
	);
}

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
