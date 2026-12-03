import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { batteryStatusQueryOptions } from "./useBatterySoc";
import { DEFAULT_UPLOAD_MS, addUpload, nextReadAt } from "../../lib/powerNow";
import type { QueryState } from "@tanstack/react-query";
import type { BatteryStatus } from "../../types/Api";

// Power now's reads: the same query as the Home battery tile, read again
// shortly after Growatt should have new figures (src/lib/powerNow.ts). Only
// while the tab is shown: TanStack skips the timer while it's hidden, and
// showing it again reads once if a read is due by then.
const usePowerNow = (enabled: boolean) => {
  // When the datalogger uploaded, as seen by the reads so far.
  const uploads = useRef<number[]>([]);

  // When to read next. null while the first read is running. After a
  // failure, at Growatt's usual pace (Try again reads straight away).
  const dueAt = (state: QueryState<BatteryStatus>) => {
    const { data, dataUpdatedAt, errorUpdatedAt, status } = state;
    if (status === "error") return errorUpdatedAt + DEFAULT_UPLOAD_MS;
    if (!data) return null;
    if (data.updatedAt)
      uploads.current = addUpload(uploads.current, Date.parse(data.updatedAt));
    return nextReadAt(dataUpdatedAt, uploads.current);
  };

  return useQuery({
    ...batteryStatusQueryOptions,
    enabled,
    refetchInterval: (query) => {
      const at = dueAt(query.state);
      return at === null ? false : Math.max(at - Date.now(), 1_000);
    },
    refetchOnWindowFocus: (query) => {
      const at = dueAt(query.state);
      return at !== null && Date.now() >= at ? "always" : false;
    },
  });
};

export default usePowerNow;
