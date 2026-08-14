import { useState } from "react";

import { controlChrome } from "#/components/ui/control";
import { cn } from "#/lib/utils.ts";

const MONTHS = [
	{ value: "01", label: "January" },
	{ value: "02", label: "February" },
	{ value: "03", label: "March" },
	{ value: "04", label: "April" },
	{ value: "05", label: "May" },
	{ value: "06", label: "June" },
	{ value: "07", label: "July" },
	{ value: "08", label: "August" },
	{ value: "09", label: "September" },
	{ value: "10", label: "October" },
	{ value: "11", label: "November" },
	{ value: "12", label: "December" },
] as const;

const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function currentYear() {
	return new Date().getFullYear();
}

function yearsDescending() {
	const latest = currentYear() + 1;
	return Array.from({ length: 71 }, (_, index) => latest - index);
}

function parseYearMonth(value: string | null | undefined) {
	if (!value || !YEAR_MONTH.test(value)) {
		return { year: "", month: "" };
	}
	const [year, month] = value.split("-");
	return { year, month };
}

function nowYearMonth() {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function MonthField({
	name,
	value,
	defaultValue = null,
	onChange,
	allowPresent = false,
	disabled = false,
	id,
	className,
}: {
	name?: string;
	value?: string | null;
	defaultValue?: string | null;
	onChange?: (value: string | null) => void;
	allowPresent?: boolean;
	disabled?: boolean;
	id?: string;
	className?: string;
}) {
	const isControlled = value !== undefined;
	const [uncontrolled, setUncontrolled] = useState<string | null>(defaultValue);
	const [draft, setDraft] = useState(() =>
		parseYearMonth(isControlled ? value : defaultValue),
	);
	const current = isControlled ? (value ?? null) : uncontrolled;
	const present = allowPresent && current === null;
	const parsed =
		current && YEAR_MONTH.test(current) ? parseYearMonth(current) : draft;

	function commit(next: string | null) {
		if (!isControlled) setUncontrolled(next);
		onChange?.(next);
	}

	function updatePart(part: "year" | "month", nextPart: string) {
		const next = {
			year: part === "year" ? nextPart : parsed.year,
			month: part === "month" ? nextPart : parsed.month,
		};
		setDraft(next);
		if (next.year && next.month) {
			commit(`${next.year}-${next.month}`);
		}
	}

	const selectClass = cn(controlChrome, "h-8 tabular-nums");

	return (
		<div
			data-slot="month-field"
			className={cn("flex flex-wrap items-center gap-2", className)}
		>
			{name ? <input type="hidden" name={name} value={current ?? ""} /> : null}
			<select
				id={id}
				aria-label="Month"
				disabled={disabled || present}
				value={parsed.month}
				className={selectClass}
				onChange={(event) => updatePart("month", event.target.value)}
			>
				<option value="">Month</option>
				{MONTHS.map((month) => (
					<option key={month.value} value={month.value}>
						{month.label}
					</option>
				))}
			</select>
			<select
				aria-label="Year"
				disabled={disabled || present}
				value={parsed.year}
				className={selectClass}
				onChange={(event) => updatePart("year", event.target.value)}
			>
				<option value="">Year</option>
				{yearsDescending().map((year) => (
					<option key={year} value={String(year)}>
						{year}
					</option>
				))}
			</select>
			{allowPresent ? (
				<label className="inline-flex items-center gap-2 text-[13px] text-[var(--ink-2)]">
					<input
						type="checkbox"
						checked={present}
						disabled={disabled}
						className="size-3.5 accent-[var(--brand)] outline-none focus-visible:[outline:2px_solid_var(--brand)] focus-visible:outline-offset-2"
						onChange={(event) => {
							if (event.target.checked) {
								commit(null);
								return;
							}
							const restored =
								draft.year && draft.month
									? `${draft.year}-${draft.month}`
									: nowYearMonth();
							commit(restored);
						}}
					/>
					Present
				</label>
			) : null}
		</div>
	);
}

export { MonthField };
