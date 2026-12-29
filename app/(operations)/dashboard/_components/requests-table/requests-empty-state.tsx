import { Button } from "@/components/ui/button";

type Props = {
	hasOtherPages: boolean;
	onReset: () => void;
};

export function RequestsEmptyState({ hasOtherPages, onReset }: Props) {
	return (
		<div className="grid justify-items-center gap-2 border-t px-4 py-10 text-center">
			<p className="text-sm font-medium">
				{hasOtherPages ? "This page is empty." : "No requests found."}
			</p>
			<Button variant="outline" size="sm" onClick={onReset}>
				{hasOtherPages ? "Back to first page" : "Clear filters"}
			</Button>
		</div>
	);
}
