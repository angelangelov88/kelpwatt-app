import { useState } from "react";
import DayChartPlot from "./DayChartPlot";
import SeriesButton from "./SeriesButton";
import HideSectionButton from "./HideSectionButton";
import useBatterySoc from "../growatt/useBatterySoc";
import {
  ALL_SHOWN,
  POWER_SERIES,
  SOC_SERIES,
  pointTime,
  toKwh,
} from "../../lib/dayChart";
import type { ChartSeries, TodayChartProps } from "../../types/Dashboard";

// Today's solar, home, battery and grid power from midnight, under the
// status tiles, with a button per line to hide or show it. Its readings come
// with Power now's (the battery read with ?day=1), on the strip's timer, so
// they need no reads of their own, and are never stored. Hidden, the reads
// leave them out. Loading, it takes the chart's height, and holds its row of
// buttons unseen, so it wraps as the real one does at any width and the page
// doesn't move when the chart comes in.
const TodayChart = ({ onHide, focusHide }: TodayChartProps) => {
  const query = useBatterySoc(true, true);
  const { isFetching } = query;
  const data = query.data?.day;
  // The read worked but Growatt didn't give the day's readings.
  const isDayMissing = query.data !== undefined && data === null;
  const [shown, setShown] = useState(ALL_SHOWN);
  const last = (data?.soc.length ?? 0) - 1;
  const latestSoc = data?.soc.filter((soc) => soc !== null).pop();

  const handleToggle = (key: ChartSeries) => {
    const updated = { ...shown, [key]: !shown[key] };
    setShown(updated);
  };

  const handleRetry = () => {
    if (isFetching) return;
    void query.refetch();
  };

  return (
    <div className="today-chart flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 min-h-7">
        <h3 className="text-sm font-semibold text-gray-400">Today</h3>
        <span className="flex items-center gap-2 text-xs text-gray-400">
          {data && last > 0 && <span>00:00 to {pointTime(last)}</span>}
          <HideSectionButton
            name="today's chart"
            onHide={onHide}
            autoFocus={focusHide}
          />
        </span>
      </div>

      {data && last > 0 ? (
        <>
          <DayChartPlot chart={data} shown={shown} />
          {query.isError && (
            <p role="status" className="text-xs text-amber-400">
              Couldn&apos;t update the chart, so it ends at the last reading it
              got.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {POWER_SERIES.map(({ key, label, color }) => (
              <SeriesButton
                key={key}
                label={label}
                color={color}
                total={`${toKwh(data.power[key]).toFixed(1)} kWh`}
                isShown={shown[key]}
                isDashed={false}
                onToggle={() => {
                  handleToggle(key);
                }}
              />
            ))}
            {latestSoc !== undefined && (
              <SeriesButton
                label={SOC_SERIES.label}
                color={SOC_SERIES.color}
                total={`${String(latestSoc)}%`}
                isShown={shown.soc}
                isDashed
                onToggle={() => {
                  handleToggle("soc");
                }}
              />
            )}
          </div>
        </>
      ) : (
        <>
          <div
            role="status"
            className="h-[200px] rounded-xl bg-gray-800 grid place-items-center p-4 text-center text-sm"
          >
            {query.isError || isDayMissing ? (
              <div className="flex flex-col items-center gap-2">
                <p className="text-amber-400">
                  Couldn&apos;t read today&apos;s figures from Growatt.
                </p>
                <button
                  onClick={handleRetry}
                  aria-disabled={isFetching}
                  className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-1 text-xs text-strong hover:border-violet-400 aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:border-gray-700 transition-colors"
                >
                  {isFetching ? "Trying again…" : "Try again"}
                </button>
              </div>
            ) : data ? (
              <p className="text-gray-400">
                No readings yet today. The chart starts with Growatt&apos;s
                first readings after midnight.
              </p>
            ) : (
              <p className="text-gray-400">Loading today&apos;s chart…</p>
            )}
          </div>
          <div aria-hidden="true" className="invisible flex flex-wrap gap-1.5">
            {[...POWER_SERIES, SOC_SERIES].map(({ label, color }) => (
              <SeriesButton
                key={label}
                label={label}
                color={color}
                total={label === SOC_SERIES.label ? "100%" : "00.0 kWh"}
                isShown
                isDashed={false}
                onToggle={() => undefined}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default TodayChart;
