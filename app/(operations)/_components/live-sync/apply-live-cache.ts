import type { QueryClient } from "@tanstack/react-query";
import {
	applyProviderEvent,
	createLiveEventTracker,
	type LiveEvent,
	liveEventSchema,
	resetLiveEventTracker,
	shouldAcceptLiveEvent,
} from "@/lib/live-events";
import type { ProvidersResponse } from "@/lib/providers";
import type { RequestDetails } from "@/lib/requests";

export function createLiveCacheUpdater(queryClient: QueryClient) {
	const tracker = createLiveEventTracker();

	function applyRawEvent(raw: unknown) {
		const parsed = liveEventSchema.safeParse(raw);
		if (!parsed.success) return;

		const event: LiveEvent = parsed.data;
		if (!shouldAcceptLiveEvent(tracker, event)) return;

		if (event.entityType === "provider") {
			queryClient.setQueryData<ProvidersResponse>(["providers"], (current) =>
				current ? applyProviderEvent(current, event) : current,
			);
			void queryClient.invalidateQueries({
				queryKey: ["requests", "detail"],
				predicate: (query) =>
					(query.state.data as RequestDetails | undefined)?.provider?.id === event.entityId,
			});
			return;
		}

		// SQLite owns list membership, ordering and pagination. Refetch the whole page.
		// Details include joined provider state: refetch rather than infer it.
		void queryClient.invalidateQueries({
			queryKey: ["requests", "detail", event.entityId],
		});
		void queryClient.invalidateQueries({ queryKey: ["requests", "summary"] });
		void queryClient.invalidateQueries({ queryKey: ["requests", "list"] });
	}

	function resyncAll() {
		resetLiveEventTracker(tracker);
		void queryClient.invalidateQueries({ queryKey: ["providers"] });
		void queryClient.invalidateQueries({ queryKey: ["requests", "list"] });
		void queryClient.invalidateQueries({ queryKey: ["requests", "summary"] });
		void queryClient.invalidateQueries({ queryKey: ["requests", "detail"] });
	}

	return { applyRawEvent, resyncAll };
}
