import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { BatteryStatus } from "../../types/Api";

// Opening the dashboard reads the battery % again once its last read is older
// than this, the same as the inverter cards.
const CACHE_MS = 5 * 60_000;

// The battery % and power now. It's Growatt's copy, updated about every 5
// minutes, so it sends the inverter no command. Shared by the Home battery
// tile, Power now and today's chart, so one read serves all three. withDay:
// also today's readings, while the chart is shown. Each has its own cache,
// so the chart never waits for a read that left them out.
const batteryStatusQueryOptions = (withDay: boolean) =>
  queryOptions({
    queryKey: ["growatt", "battery", { withDay }],
    queryFn: () =>
      apiRequest<BatteryStatus>(`growatt/battery${withDay ? "?day=1" : ""}`),
    staleTime: CACHE_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });

// The battery % for the status strip, read when the dashboard opens.
// enabled: only with a Growatt login. withDay: today's chart is shown.
const useBatterySoc = (enabled: boolean, withDay: boolean) =>
  useQuery({ ...batteryStatusQueryOptions(withDay), enabled });

export { batteryStatusQueryOptions };
export default useBatterySoc;
