import StatusTile from "./StatusTile";
import TimeAgo from "../../components/TimeAgo";
import useBatterySoc from "../growatt/useBatterySoc";
import type { BatteryTileProps } from "../../types/Dashboard";

// The battery %, read when the dashboard opens. When Growatt has lost touch
// with the inverter it says so, rather than showing an old number.
const BatteryTile = ({ enabled, withDay }: BatteryTileProps) => {
  const query = useBatterySoc(enabled, withDay);
  const soc = query.isError ? undefined : query.data?.soc;
  const isOffline =
    query.isError && query.error.message.toLowerCase().includes("offline");

  const handleRetry = () => {
    void query.refetch();
  };

  if (soc !== undefined)
    return (
      <StatusTile
        label="Home battery"
        value={`${String(soc)}%`}
        valueClassName="text-strong text-xl leading-tight"
        detail={<TimeAgo at={query.dataUpdatedAt} prefix="read" />}
        wide
      >
        <div
          role="meter"
          aria-label="Home battery level"
          aria-valuenow={soc}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 my-0.5 rounded-full bg-gray-700 overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${String(soc)}%` }}
          />
        </div>
      </StatusTile>
    );

  return (
    <StatusTile
      label="Home battery"
      value={isOffline ? "Offline" : query.isError ? "Unknown" : "…"}
      valueClassName={
        query.isError
          ? "text-amber-400 text-xl leading-tight"
          : "text-strong text-xl leading-tight"
      }
      detail={
        query.isError ? (
          <>
            {isOffline
              ? "Growatt can't reach your inverter. "
              : "Couldn't read your battery. "}
            <button
              onClick={handleRetry}
              className="underline hover:text-gray-200"
            >
              Try again
            </button>
          </>
        ) : (
          "Reading your battery…"
        )
      }
      wide
    />
  );
};

export default BatteryTile;
