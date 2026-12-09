import { useQuery } from "@tanstack/react-query";
import StatusTile from "./StatusTile";
import TimeAgo from "../../components/TimeAgo";
import {
  automationStatusQueryOptions,
  isStatusStale,
} from "../octopus/useAutomation";
import type { AutomationTileProps } from "../../types/Dashboard";

const ukClock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  });

// Whether automatic charging is on, and how its last check went. The status
// is only fetched while it's on.
const AutomationTile = ({ isOn }: AutomationTileProps) => {
  const { data: status, dataUpdatedAt } = useQuery({
    ...automationStatusQueryOptions,
    enabled: isOn,
  });
  const label = "Automatic charging";

  if (!isOn)
    return (
      <StatusTile
        label={label}
        value="Off"
        valueClassName="text-gray-300"
        detail="Turn it on in Automations"
      />
    );

  if (!status)
    return <StatusTile label={label} value="On" detail="Checking…" />;

  if (status.paused)
    return (
      <StatusTile
        label={label}
        value="Paused"
        valueClassName="text-amber-400"
        detail={
          status.error?.code === "growatt_locked"
            ? "Growatt locked the account"
            : "A saved login was refused"
        }
      />
    );

  if (!status.checkedAt)
    return (
      <StatusTile
        label={label}
        value="On"
        valueClassName="text-emerald-400"
        detail="First check within 5 min"
      />
    );

  if (isStatusStale(status, dataUpdatedAt))
    return (
      <StatusTile
        label={label}
        value="Stopped"
        valueClassName="text-amber-400"
        detail={`Last checked ${ukClock(status.checkedAt)}`}
      />
    );

  return (
    <StatusTile
      label={label}
      value="On"
      valueClassName={status.error ? "text-amber-400" : "text-emerald-400"}
      detail={
        status.error ? (
          "Last check failed"
        ) : (
          <TimeAgo at={new Date(status.checkedAt).getTime()} prefix="Checked" />
        )
      }
    />
  );
};

export default AutomationTile;
