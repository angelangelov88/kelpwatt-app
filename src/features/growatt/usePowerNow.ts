import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { batteryStatusQueryOptions } from "./useBatterySoc";
import { DEFAULT_UPLOAD_MS, addUpload, nextReadAt } from "../../lib/powerNow";
import type { QueryState } from "@tanstack/react-query";
import type { BatteryStatus } from "../../types/Api";

// The timer for Power now and today's chart: the Home battery tile's query,
// read again shortly after Growatt should have new figures
// (src/lib/powerNow.ts). Only while the tab is shown: TanStack skips the
// timer while it's hidden, and showing it again reads once if a read is due
// by then. Used once, by the status strip, so two timers never race; the
// parts show the query with useBatterySoc. withDay: today's chart is shown,
// so its readings come with each read.
const usePowerNow = (enabled: boolean, withDay: boolean) => {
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
    ...batteryStatusQueryOptions(withDay),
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
