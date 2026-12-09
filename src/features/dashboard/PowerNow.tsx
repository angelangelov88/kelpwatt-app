import PowerFlowDiagram from "./PowerFlowDiagram";
import HideSectionButton from "./HideSectionButton";
import useBatterySoc from "../growatt/useBatterySoc";
import { toUkClock } from "../../lib/chargePlan";
import type { PowerNowProps } from "../../types/Dashboard";

// Where power is flowing now, at the start of the status strip. The strip
// reads shortly after Growatt should have new figures, only while the tab is
// shown (usePowerNow), and never stores them. When Growatt has lost touch with the
// inverter, or the read failed, it says so instead of showing old figures.
// Hidden (and the chart too), the strip doesn't keep reading.
const PowerNow = ({ onHide, focusHide, withDay }: PowerNowProps) => {
  const query = useBatterySoc(true, withDay);
  const { data, isFetching } = query;
  const isOffline =
    query.isError && query.error.message.toLowerCase().includes("offline");
  // Growatt's own time when it gave one, else when the app read it.
  const readAt = data?.updatedAt
    ? new Date(data.updatedAt)
    : new Date(query.dataUpdatedAt);

  const handleRefresh = () => {
    if (isFetching) return;
    void query.refetch();
  };

  return (
    <div className="power-now flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-400">Power now</h3>
        <span className="flex items-center gap-1.5 text-xs text-gray-400">
          {data && !query.isError && (
            <time dateTime={readAt.toISOString()}>
              Read {toUkClock(readAt)}
            </time>
          )}
          <button
            onClick={handleRefresh}
            aria-disabled={isFetching}
            aria-label={isFetching ? "Reading Power now" : "Refresh Power now"}
            title="Refresh"
            className="grid place-items-center w-7 h-7 rounded-lg border border-gray-700 bg-gray-800 text-strong hover:border-violet-400 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:border-gray-700 transition-colors"
          >
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              aria-hidden="true"
              className={isFetching ? "motion-safe:animate-spin" : ""}
            >
              <path
                d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <HideSectionButton
            name="Power now"
            onHide={onHide}
            autoFocus={focusHide}
          />
        </span>
      </div>

      {/* In the middle of the height the tiles and chart beside it give. */}
      <div className="flex-1 flex flex-col justify-center">
        {data?.power && !query.isError ? (
          <PowerFlowDiagram power={data.power} soc={data.soc} />
        ) : (
          <div
            role="status"
            className="power-now-figure aspect-[5/4] w-full rounded-xl bg-gray-800 grid place-items-center p-4 text-center text-sm"
          >
            {query.isError ? (
              <p className="text-amber-400">
                {isOffline
                  ? "Your inverter is offline in Growatt, so there are no figures to show."
                  : "Couldn't read the power figures. Press Refresh to try again."}
              </p>
            ) : data ? (
              <p className="text-gray-400">
                Growatt didn&apos;t give the power figures this time.
              </p>
            ) : (
              <p className="text-gray-400">Reading power figures…</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PowerNow;
