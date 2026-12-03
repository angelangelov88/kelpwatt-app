import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { BatteryStatus } from "../../types/Api";

// Opening the dashboard reads the battery % again once its last read is older
// than this, the same as the inverter cards.
const CACHE_MS = 5 * 60_000;

// The battery % and power now. It's Growatt's copy, updated about every 5
// minutes, so it sends the inverter no command. Shared by the Home battery
// tile and Power now, so one read serves both.
const batteryStatusQueryOptions = queryOptions({
  queryKey: ["growatt", "battery"],
  queryFn: () => apiRequest<BatteryStatus>("growatt/battery"),
  staleTime: CACHE_MS,
  refetchOnWindowFocus: false,
  retry: false,
});

// The battery % for the status strip, read when the dashboard opens.
// enabled: only with a Growatt login.
const useBatterySoc = (enabled: boolean) =>
  useQuery({ ...batteryStatusQueryOptions, enabled });

export { batteryStatusQueryOptions };
export default useBatterySoc;
