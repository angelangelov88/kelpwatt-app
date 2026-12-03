import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { DayChartReply } from "../../types/Api";

// Growatt adds a reading about every 5 minutes.
const READ_EVERY_MS = 5 * 60_000;

// Today's readings for the dashboard's chart, read again every 5 minutes
// while the tab is shown (TanStack skips the timer while it's hidden) and on
// coming back to it once that's due. Only while the chart is shown, as it is
// only mounted then. Never stored.
const useDayChart = () =>
  useQuery({
    queryKey: ["growatt", "day"],
    queryFn: () => apiRequest<DayChartReply>("growatt/day"),
    staleTime: READ_EVERY_MS,
    refetchInterval: READ_EVERY_MS,
    retry: false,
  });

export default useDayChart;
