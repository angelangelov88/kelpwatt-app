import { useQuery } from "@tanstack/react-query";
import StoredCompareTable from "./StoredCompareTable";
import {
  chargePeriodsQueryOptions,
  dischargePeriodsQueryOptions,
  fetchGrowattCopy,
} from "./useGrowatt";

// Seconds since the page started loading, for when each answer came.
const sincePageLoad = (at: number) =>
  `${((at - performance.timeOrigin) / 1000).toFixed(1)}s`;

// For testing, on the dashboard with ?compare=1 only: Growatt's copy of the
// charge and export times beside what the inverter holds. Its reads are its
// own, apart from the cards'; the inverter is only read when asked, as it
// takes about 5s a card.
const StoredSettingsTest = () => {
  const stored = useQuery({
    queryKey: ["growatt", "compare", "copy"],
    queryFn: async () => {
      const startedAt = performance.now();
      const data = await fetchGrowattCopy();
      return { ...data, tookMs: performance.now() - startedAt };
    },
    retry: false,
    staleTime: Infinity,
  });
  const charge = useQuery({
    queryKey: ["growatt", "compare", "charge"],
    queryFn: chargePeriodsQueryOptions.queryFn,
    enabled: false,
    retry: false,
  });
  const discharge = useQuery({
    queryKey: ["growatt", "compare", "discharge"],
    queryFn: dischargePeriodsQueryOptions.queryFn,
    enabled: false,
    retry: false,
  });
  const isReadingInverter = charge.isFetching || discharge.isFetching;

  const handleReadInverter = () => {
    if (isReadingInverter) return;
    void charge.refetch();
    void discharge.refetch();
  };

  const inverterLine = (query: typeof charge) =>
    query.isFetching
      ? "reading…"
      : query.isError
        ? `failed: ${query.error.message}`
        : query.data
          ? `came at ${sincePageLoad(query.dataUpdatedAt)}`
          : "not read yet";

  return (
    <section
      aria-labelledby="stored-test-heading"
      className="rounded-2xl bg-gray-900 border border-amber-400/60 p-3 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stored-test-heading" className="text-sm font-semibold">
          Compare: Growatt&apos;s copy vs the inverter
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              if (stored.isFetching) return;
              void stored.refetch();
            }}
            aria-disabled={stored.isFetching}
            className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1 text-xs text-strong hover:border-violet-400 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:border-gray-700 transition-colors"
          >
            {stored.isFetching ? "Reading Growatt's copy…" : "Read copy again"}
          </button>
          <button
            onClick={handleReadInverter}
            aria-disabled={isReadingInverter}
            className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-1 text-xs text-strong hover:border-violet-400 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:border-gray-700 transition-colors"
          >
            {isReadingInverter ? "Reading the inverter…" : "Read inverter"}
          </button>
        </div>
      </div>

      <ul className="text-xs text-gray-400 flex flex-col gap-0.5">
        <li>
          Growatt&apos;s copy:{" "}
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
        <li>Charge times from the inverter: {inverterLine(charge)}</li>
        <li>Export times from the inverter: {inverterLine(discharge)}</li>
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
