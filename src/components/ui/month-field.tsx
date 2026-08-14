import { useId } from "react";

import { Field } from "#/components/field";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";

const MONTHS = [
	["01", "January"],
	["02", "February"],
	["03", "March"],
	["04", "April"],
	["05", "May"],
	["06", "June"],
	["07", "July"],
	["08", "August"],
	["09", "September"],
	["10", "October"],
	["11", "November"],
	["12", "December"],
] as const;

const YEAR_START = 1960;

export function currentYearMonth() {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function years() {
	const end = new Date().getFullYear() + 1;
	const list: string[] = [];
	for (let year = end; year >= YEAR_START; year -= 1) {
		list.push(String(year));
	}
	return list;
}

const YEAR_OPTIONS = years();
const EMPTY = "__empty";

function parse(value: string | null | undefined) {
	if (!value) return { year: "", month: "" };
	const match = value.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
	if (!match?.[1] || !match[2]) return { year: "", month: "" };
	return { year: match[1], month: match[2] };
}

export function MonthField({
	label,
	value,
	onChange,
	onBlur,
	allowPresent,
	optional,
}: {
	label: string;
	value: string | null | undefined;
	onChange: (value: string | null | undefined) => void;
	onBlur?: () => void;
	allowPresent?: boolean;
	optional?: boolean;
}) {
	const present = allowPresent && value === null;
	const parsed = parse(value ?? undefined);
	const monthId = useId();
	const yearId = useId();

	function emit(month: string, year: string) {
		if (!month || !year) {
			onChange(optional ? undefined : value ?? undefined);
			return;
		}
		onChange(`${year}-${month}`);
	}

	return (
		<Field label={label}>
			<div className="flex flex-wrap items-end gap-2">
				<div className="grid gap-1">
					<label className="sr-only" htmlFor={monthId}>
						Month
					</label>
					<Select
						value={present ? EMPTY : parsed.month || EMPTY}
						disabled={present}
						onValueChange={(month) => {
							if (month === EMPTY) {
								onChange(optional ? undefined : null);
								return;
							}
							emit(month, parsed.year || String(new Date().getFullYear()));
						}}
					>
						<SelectTrigger id={monthId} className="w-[9.5rem]" onBlur={onBlur}>
							<SelectValue placeholder="Month" />
						</SelectTrigger>
						<SelectContent>
							{optional ? <SelectItem value={EMPTY}>—</SelectItem> : null}
							{MONTHS.map(([code, name]) => (
								<SelectItem key={code} value={code}>
									{name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="grid gap-1">
					<label className="sr-only" htmlFor={yearId}>
						Year
					</label>
					<Select
						value={present ? EMPTY : parsed.year || EMPTY}
						disabled={present}
						onValueChange={(year) => {
							if (year === EMPTY) {
								onChange(optional ? undefined : null);
								return;
							}
							emit(parsed.month || "01", year);
						}}
					>
						<SelectTrigger id={yearId} className="w-[6.5rem]" onBlur={onBlur}>
							<SelectValue placeholder="Year" />
						</SelectTrigger>
						<SelectContent>
							{optional ? <SelectItem value={EMPTY}>—</SelectItem> : null}
							{YEAR_OPTIONS.map((year) => (
								<SelectItem key={year} value={year}>
									{year}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				{allowPresent ? (
					<div className="mb-2 flex items-center gap-2 text-[13px]">
						<Checkbox
							checked={present}
							onCheckedChange={(checked) => {
								onChange(checked === true ? null : currentYearMonth());
							}}
							aria-label="Present"
						/>
						<span>Present</span>
					</div>
				) : null}
			</div>
		</Field>
	);
}
