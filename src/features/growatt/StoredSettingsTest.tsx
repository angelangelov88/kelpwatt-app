import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import StoredCompareTable from "./StoredCompareTable";
import {
  chargePeriodsQueryOptions,
  dischargePeriodsQueryOptions,
} from "./useGrowatt";
import type { StoredSettings } from "../../types/Api";

// Seconds since the page started loading, for when each answer came.
const sincePageLoad = (at: number) =>
  `${((at - performance.timeOrigin) / 1000).toFixed(1)}s`;

// TEST, to be removed: Growatt's stored copy of the charge and export times
// (one quick read) beside the inverter reads the Charge times and Export
// times cards already make. It only follows their cache, so it adds no
// inverter reads.
const StoredSettingsTest = () => {
  const stored = useQuery({
    queryKey: ["growatt", "storedTest"],
    queryFn: async () => {
      const startedAt = performance.now();
      const data = await apiRequest<StoredSettings>("growatt/stored");
      return { ...data, tookMs: performance.now() - startedAt };
    },
    retry: false,
    staleTime: Infinity,
  });
  const charge = useQuery({ ...chargePeriodsQueryOptions, enabled: false });
  const discharge = useQuery({
    ...dischargePeriodsQueryOptions,
    enabled: false,
  });

  return (
    <section
      aria-labelledby="stored-test-heading"
      className="rounded-2xl bg-gray-900 border border-amber-400/60 p-3 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stored-test-heading" className="text-sm font-semibold">
          Test: Growatt&apos;s stored settings vs the inverter
        </h2>
        <button
          onClick={() => {
            if (stored.isFetching) return;
            void stored.refetch();
          }}
          aria-disabled={stored.isFetching}
          className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1 text-xs text-strong hover:border-violet-400 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:border-gray-700 transition-colors"
        >
          {stored.isFetching
            ? "Reading stored copy…"
            : "Read stored copy again"}
        </button>
      </div>

      <ul className="text-xs text-gray-400 flex flex-col gap-0.5">
        <li>
          Stored copy:{" "}
          {stored.data
            ? `took ${(stored.data.tookMs / 1000).toFixed(2)}s, came at ${sincePageLoad(stored.dataUpdatedAt)}${
                stored.data.updatedAt
                  ? `, Growatt last heard from the inverter at ${new Date(stored.data.updatedAt).toLocaleTimeString("en-GB")}`
                  : ""
              }`
            : stored.isError
              ? `failed: ${stored.error.message}`
              : "loading…"}
        </li>
        <li>
          Charge times from the inverter:{" "}
          {charge.data
            ? `came at ${sincePageLoad(charge.dataUpdatedAt)}`
            : "waiting for the Charge times card…"}
        </li>
        <li>
          Export times from the inverter:{" "}
          {discharge.data
            ? `came at ${sincePageLoad(discharge.dataUpdatedAt)}`
            : "waiting for the Export times card…"}
        </li>
      </ul>

      {stored.data && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StoredCompareTable
            title="Charge times"
            stored={stored.data.charge}
            live={charge.data}
          />
          <StoredCompareTable
            title="Export times"
            stored={stored.data.discharge}
            live={discharge.data}
          />
        </div>
      )}
    </section>
  );
};

export default StoredSettingsTest;
