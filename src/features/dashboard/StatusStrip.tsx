import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import StatusTile from "./StatusTile";
import BatteryTile from "./BatteryTile";
import AutomationTile from "./AutomationTile";
import PowerNow from "./PowerNow";
import useSettings from "../settings/useSettings";
import {
  chargePeriodsQueryOptions,
  dischargePeriodsQueryOptions,
} from "../growatt/useGrowatt";
import { slotsQueryOptions } from "../octopus/useOctopus";
import { happyHoursQueryOptions } from "../octopus/useHappyHours";
import { nextCharge, nextDispatch, nextExport } from "../../lib/statusStrip";
import type { Planned } from "../../types/Status";
import type { StatusStripProps } from "../../types/Dashboard";

// "Tomorrow · Your window · stops at 95%". Today is left out.
const describe = (item: Planned) =>
  [
    item.day === "Today" ? null : item.day,
    item.source,
    item.stopSOC === null ? null : `stops at ${String(item.stopSOC)}%`,
  ]
    .filter(Boolean)
    .join(" · ");

// Power now, then what happens next, at the top of the dashboard, without
// opening a card. It only uses data the dashboard loads anyway (and the
// inverter cards' cache), so it adds no Growatt or Octopus calls besides the
// battery and power read. Tiles for a provider that isn't connected are left
// out.
const StatusStrip = ({ hasGrowatt, hasOctopus, forms }: StatusStripProps) => {
  const { data: settings } = useSettings();
  const { data: slots } = useQuery({
    ...slotsQueryOptions,
    enabled: hasOctopus,
  });
  const { data: happyHours } = useQuery({
    ...happyHoursQueryOptions,
    enabled: hasOctopus,
  });
  // The inverter cards read these; the strip only follows their cache.
  const { data: chargePeriods } = useQuery({
    ...chargePeriodsQueryOptions,
    enabled: false,
  });
  const { data: dischargePeriods } = useQuery({
    ...dischargePeriodsQueryOptions,
    enabled: false,
  });

  // Moves "next" on as time passes, even when no data changes.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => {
      clearInterval(id);
    };
  }, []);

  const dispatches = slots?.plannedDispatches ?? [];
  const bookings = happyHours?.bookings ?? [];
  const showCar = hasOctopus && slots?.hasSmartDevice === true;
  const showGrowatt = hasGrowatt && settings !== undefined;
  const tileCount =
    (hasGrowatt ? 1 : 0) + (showGrowatt ? 3 : 0) + (showCar ? 1 : 0);
  if (tileCount === 0) return null;

  const charge = showGrowatt
    ? nextCharge(
        { periods: chargePeriods, settings, dispatches, bookings },
        now,
      )
    : null;
  const exporting = showGrowatt
    ? nextExport({ periods: dischargePeriods, settings, bookings }, now)
    : null;
  const car = nextDispatch(dispatches, now);

  return (
    <section
      aria-labelledby="status-heading"
      className="status-strip rounded-2xl bg-gray-900 border border-gray-800 p-3"
    >
      <h2 id="status-heading" className="sr-only">
        Now and next
      </h2>
      <div className="status-layout">
        {hasGrowatt && <PowerNow />}
        <div
          className="status-tiles"
          style={{ "--tiles": Math.min(tileCount, 5) } as CSSProperties}
        >
          {hasGrowatt && <BatteryTile enabled={hasGrowatt} />}

          {showGrowatt && <AutomationTile isOn={settings.automationEnabled} />}

          {showGrowatt &&
            (exporting ? (
              <StatusTile
                label={exporting.isNow ? "Exporting now" : "Next export"}
                value={
                  exporting.isNow
                    ? exporting.stopSOC === null
                      ? `until ${exporting.end ?? "…"}`
                      : `until ${String(exporting.stopSOC)}%`
                    : exporting.time
                }
                detail={
                  exporting.isNow
                    ? [
                        exporting.source,
                        exporting.end && `ends ${exporting.end}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : describe(exporting)
                }
              />
            ) : (
              <StatusTile
                label="Next export"
                value={
                  !dischargePeriods && forms.dischargeReader.isReading
                    ? "…"
                    : "None planned"
                }
                valueClassName="text-gray-300"
                detail={
                  dischargePeriods
                    ? "No export times set"
                    : forms.dischargeReader.isReading
                      ? "Reading your inverter…"
                      : "Export times not read yet"
                }
              />
            ))}

          {showGrowatt &&
            (charge ? (
              <StatusTile
                label={charge.isNow ? "Charging now" : "Next charge"}
                value={
                  charge.isNow ? `until ${charge.end ?? "…"}` : charge.time
                }
                detail={describe(charge)}
              />
            ) : (
              <StatusTile
                label="Next charge"
                value={
                  !chargePeriods && forms.chargeReader.isReading
                    ? "…"
                    : "None planned"
                }
                valueClassName="text-gray-300"
                detail={
                  chargePeriods
                    ? "No charge times set"
                    : forms.chargeReader.isReading
                      ? "Reading your inverter…"
                      : "Charge times not read yet"
                }
              />
            ))}

          {showCar && (
            <StatusTile
              label="Car"
              value={
                car ? (car.isNow ? "Charging" : "Plugged in") : "Not plugged in"
              }
              valueClassName={car ? "text-strong" : "text-gray-300"}
              detail={
                car
                  ? car.isNow
                    ? `Until ${car.end ?? "…"}`
                    : `Charging planned ${car.day === "Today" ? "" : `${car.day} `}${car.time}`
                  : "No charging planned"
              }
            />
          )}
        </div>
      </div>
    </section>
  );
};

export default StatusStrip;
