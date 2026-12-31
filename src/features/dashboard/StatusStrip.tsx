import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import StatusTile from "./StatusTile";
import BatteryTile from "./BatteryTile";
import AutomationTile from "./AutomationTile";
import PowerNow from "./PowerNow";
import TodayChart from "./TodayChart";
import HideSectionButton from "./HideSectionButton";
import ShowSectionButton from "./ShowSectionButton";
import useDashboardSections from "./useDashboardSections";
import usePowerNow from "../growatt/usePowerNow";
import useSettings from "../settings/useSettings";
import {
  chargePeriodsQueryOptions,
  dischargePeriodsQueryOptions,
} from "../growatt/useGrowatt";
import { slotsQueryOptions } from "../octopus/useOctopus";
import { happyHoursQueryOptions } from "../octopus/useHappyHours";
import { nextCharge, nextDispatch, nextExport } from "../../lib/statusStrip";
import type { Planned } from "../../types/Status";
import type { DashboardSection } from "../../types/Api";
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
// battery read, which brings power now and today's chart with it. Tiles for a provider that isn't
// connected are left out. Power now, the tiles and the chart each have a Hide
// button; a hidden part becomes a Show button at the bottom, and the choice
// is saved in the settings.
const StatusStrip = ({ hasGrowatt, hasOctopus, forms }: StatusStripProps) => {
  const { data: settings } = useSettings();
  const { sections, setShown } = useDashboardSections();
  // The part last hidden or shown, so focus moves to its new button.
  const [lastToggled, setLastToggled] = useState<DashboardSection | null>(null);
  // One timer reads the battery, power now and today's chart (when shown)
  // together, while Power now or the chart is shown.
  const withDay = hasGrowatt && sections?.dayChart === true;
  usePowerNow(
    hasGrowatt && sections !== undefined && (sections.powerNow || withDay),
    withDay,
  );
  const { data: slots, isLoading: isSlotsLoading } = useQuery({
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
  // Shown while the slots load, until Octopus says there's no car or charger.
  const showCar = hasOctopus && (slots ? slots.hasSmartDevice : isSlotsLoading);
  const showGrowatt = hasGrowatt && settings !== undefined;
  const tileCount =
    (hasGrowatt ? 1 : 0) + (showGrowatt ? 3 : 0) + (showCar ? 1 : 0);
  if (tileCount === 0 || !sections) return null;

  const handleToggle = (section: DashboardSection, isShown: boolean) => {
    setLastToggled(section);
    setShown(section, isShown);
  };
  const isPowerNowShown = hasGrowatt && sections.powerNow;
  const isPowerNowHidden = hasGrowatt && !sections.powerNow;
  const isChartShown = withDay;
  const isChartHidden = hasGrowatt && !sections.dayChart;
  const isAnyShown = isPowerNowShown || sections.statusTiles || isChartShown;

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
  // Plugged in with nothing planned (its target met) counts too.
  const isCarPluggedIn = Boolean(car) || slots?.carPluggedIn === true;

  return (
    <section
      aria-labelledby="status-heading"
      className="status-strip rounded-2xl bg-gray-900 border border-gray-800 p-3"
    >
      <h2 id="status-heading" className="sr-only">
        Now and next
      </h2>
      {isAnyShown && (
        <div className="status-layout">
          {isPowerNowShown && (
            <PowerNow
              onHide={() => {
                handleToggle("powerNow", false);
              }}
              focusHide={lastToggled === "powerNow"}
              withDay={withDay}
            />
          )}
          {(sections.statusTiles || isChartShown) && (
            <div className="status-main flex flex-col gap-3">
              {sections.statusTiles && (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2 min-h-7">
                    <h3 className="text-sm font-semibold text-gray-400">
                      Status
                    </h3>
                    <HideSectionButton
                      name="status tiles"
                      onHide={() => {
                        handleToggle("statusTiles", false);
                      }}
                      autoFocus={lastToggled === "statusTiles"}
                    />
                  </div>
                  <div
                    className="status-tiles"
                    style={
                      { "--tiles": Math.min(tileCount, 5) } as CSSProperties
                    }
                  >
                    {hasGrowatt && (
                      <BatteryTile enabled={hasGrowatt} withDay={withDay} />
                    )}

                    {showGrowatt && (
                      <AutomationTile isOn={settings.automationEnabled} />
                    )}

                    {showGrowatt &&
                      (exporting ? (
                        <StatusTile
                          label={
                            exporting.isNow ? "Exporting now" : "Next export"
                          }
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
                            charge.isNow
                              ? `until ${charge.end ?? "…"}`
                              : charge.time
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
                          !slots
                            ? "…"
                            : car?.isNow
                              ? "Charging"
                              : isCarPluggedIn
                                ? "Plugged in"
                                : "Not plugged in"
                        }
                        valueClassName={
                          isCarPluggedIn ? "text-strong" : "text-gray-300"
                        }
                        detail={
                          !slots
                            ? "Loading your Octopus slots…"
                            : car
                              ? car.isNow
                                ? `Until ${car.end ?? "…"}`
                                : `Charging planned ${car.day === "Today" ? "" : `${car.day} `}${car.time}`
                              : "No charging planned"
                        }
                      />
                    )}
                  </div>
                </div>
              )}
              {isChartShown && (
                <TodayChart
                  onHide={() => {
                    handleToggle("dayChart", false);
                  }}
                  focusHide={lastToggled === "dayChart"}
                />
              )}
            </div>
          )}
        </div>
      )}

      {(isPowerNowHidden || !sections.statusTiles || isChartHidden) && (
        <div className={`flex flex-wrap gap-2 ${isAnyShown ? "mt-3" : ""}`}>
          {isPowerNowHidden && (
            <ShowSectionButton
              name="Power now"
              onShow={() => {
                handleToggle("powerNow", true);
              }}
              autoFocus={lastToggled === "powerNow"}
            />
          )}
          {!sections.statusTiles && (
            <ShowSectionButton
              name="status tiles"
              onShow={() => {
                handleToggle("statusTiles", true);
              }}
              autoFocus={lastToggled === "statusTiles"}
            />
          )}
          {isChartHidden && (
            <ShowSectionButton
              name="today's chart"
              onShow={() => {
                handleToggle("dayChart", true);
              }}
              autoFocus={lastToggled === "dayChart"}
            />
          )}
        </div>
      )}
    </section>
  );
};

export default StatusStrip;
