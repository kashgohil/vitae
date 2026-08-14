import { toast } from "sonner";

export type UndoableDeleteArgs = {
	onDelete: () => void | Promise<void>;
	restore: () => void | Promise<void>;
	title?: string;
};

export function useUndoableDelete() {
	return async function undoableDelete({
		onDelete,
		restore,
		title = "Deleted",
	}: UndoableDeleteArgs) {
		await onDelete();
		toast.success(title, {
			action: {
				label: "Undo",
				onClick: () => {
					void restore();
				},
			},
		});
	};
}
