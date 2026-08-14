import { useToast } from "#/components/ui/toast";

export type UndoableDeleteArgs = {
	onDelete: () => void | Promise<void>;
	restore: () => void | Promise<void>;
	title?: string;
};

export function useUndoableDelete() {
	const { toast } = useToast();

	return async function undoableDelete({
		onDelete,
		restore,
		title = "Deleted",
	}: UndoableDeleteArgs) {
		await onDelete();
		toast({
			tone: "ok",
			title,
			action: {
				label: "Undo",
				onClick: () => {
					void restore();
				},
			},
		});
	};
}
