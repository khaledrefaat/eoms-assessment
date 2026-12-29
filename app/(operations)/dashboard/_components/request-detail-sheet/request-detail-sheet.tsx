"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import type { RequestDetails } from "@/lib/requests";
import {
	fetchData,
	LoadError,
	RequestError,
	useExpiredSession,
} from "../../../_components/operations-query";
import { CancelRequestDialog } from "./cancel-request-dialog";
import {
	type DetailNotice,
	RequestDetailContent,
} from "./request-detail-content";
import { RequestDetailSkeleton } from "./request-detail-skeleton";

function RequestDetailBody({
	requestId,
	isAdmin,
}: {
	requestId: string;
	isAdmin: boolean;
}) {
	const queryClient = useQueryClient();
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [notice, setNotice] = useState<DetailNotice | null>(null);

	const detail = useQuery({
		queryKey: ["requests", "detail", requestId],
		queryFn: ({ signal }) =>
			fetchData<RequestDetails>(`/api/requests/${requestId}`, { signal }),
	});

	const cancelMutation = useMutation({
		mutationFn: (id: string) =>
			fetchData<RequestDetails>(`/api/requests/${id}/cancel`, {
				method: "POST",
			}),
		onSuccess: async (updated) => {
			// Abort background snapshots before publishing the committed mutation.
			await queryClient.cancelQueries({ queryKey: ["requests", "detail", updated.id], exact: true });
			queryClient.setQueryData(["requests", "detail", updated.id], updated);
			setConfirmOpen(false);
			setNotice({
				variant: "default",
				message: `Request ${updated.id} has been cancelled.`,
			});
			void queryClient.invalidateQueries({ queryKey: ["requests", "detail", updated.id], exact: true });
			void queryClient.invalidateQueries({ queryKey: ["requests", "list"] });
			void queryClient.invalidateQueries({ queryKey: ["requests", "summary"] });
		},
		onError: (error) => {
			setConfirmOpen(false);
			if (error instanceof RequestError && error.status === 409) {
				setNotice({
					variant: "destructive",
					message:
						"This request has already changed and can no longer be cancelled. Showing the latest status.",
				});
				void queryClient.invalidateQueries({
					queryKey: ["requests", "detail", requestId],
				});
				void queryClient.invalidateQueries({ queryKey: ["requests", "list"] });
				void queryClient.invalidateQueries({
					queryKey: ["requests", "summary"],
				});
				return;
			}
			setNotice({
				variant: "destructive",
				message:
					error instanceof Error
						? error.message
						: "Could not cancel the request.",
			});
		},
	});

	const expired = useExpiredSession(detail.error ?? cancelMutation.error);
	const request = detail.data;
	const canCancel = isAdmin && request?.status === "pending";
	const errorMessage =
		detail.error instanceof RequestError && detail.error.status === 404
			? "This request could not be found."
			: "Could not load request details.";

	return (
		<>
			{expired ? (
				<p role="status" className="px-4 text-sm">
					Returning to sign-in…
				</p>
			) : detail.isPending ? (
				<RequestDetailSkeleton />
			) : detail.isError ? (
				<div className="px-4">
					<LoadError
						message={errorMessage}
						retry={() => void detail.refetch()}
					/>
				</div>
			) : request ? (
				<>
					<RequestDetailContent request={request} notice={notice} />
					{canCancel && (
						<SheetFooter className="border-t">
							<Button
								variant="destructive"
								disabled={cancelMutation.isPending}
								onClick={() => setConfirmOpen(true)}
							>
								Cancel request
							</Button>
						</SheetFooter>
					)}
				</>
			) : null}

			<CancelRequestDialog
				open={confirmOpen}
				requestId={request?.id}
				customerName={request?.customerName}
				pending={cancelMutation.isPending}
				onOpenChange={setConfirmOpen}
				onConfirm={() => {
					if (request) cancelMutation.mutate(request.id);
				}}
			/>
		</>
	);
}

type Props = {
	requestId: string | null;
	isAdmin: boolean;
	onOpenChange: (open: boolean) => void;
};

export function RequestDetailSheet({
	requestId,
	isAdmin,
	onOpenChange,
}: Props) {
	return (
		<Sheet open={requestId !== null} onOpenChange={onOpenChange}>
			<SheetContent className="overflow-y-auto sm:max-w-md">
				<SheetHeader>
					<SheetTitle className="font-mono">
						{requestId ?? "Request details"}
					</SheetTitle>
					<SheetDescription>
						Service request details, coordinates, current status, and timestamps.
					</SheetDescription>
				</SheetHeader>
				{requestId !== null && (
					<RequestDetailBody
						key={requestId}
						requestId={requestId}
						isAdmin={isAdmin}
					/>
				)}
			</SheetContent>
		</Sheet>
	);
}
