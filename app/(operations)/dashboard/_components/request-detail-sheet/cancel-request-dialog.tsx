"use client";

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
	open: boolean;
	requestId?: string;
	customerName?: string;
	pending: boolean;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => void;
};

export function CancelRequestDialog({
	open,
	requestId,
	customerName,
	pending,
	onOpenChange,
	onConfirm,
}: Props) {
	return (
		<AlertDialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!pending) onOpenChange(nextOpen);
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Cancel {requestId}?</AlertDialogTitle>
					<AlertDialogDescription>
						This marks the pending request for {customerName} as cancelled and
						updates the operations dashboard immediately.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={pending}>Keep pending</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						disabled={pending}
						onClick={(event) => {
							event.preventDefault();
							if (!pending) onConfirm();
						}}
					>
						{pending ? "Cancelling…" : "Confirm cancellation"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
