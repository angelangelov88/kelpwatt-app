import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import TextField from "../../components/TextField";
import { GROWATT_RESET } from "../../lib/dailyExport";
import type {
  AutomaticExport,
  CarPause,
  DailyExport,
  HappyHourSettings,
} from "../../types/Api";
import type { RuleGroupProps } from "../../types/Automations";
import AutomaticExportForm from "./AutomaticExportForm";
import ExportPresetsForm from "./ExportPresetsForm";
import { slotsQueryOptions } from "../octopus/useOctopus";
import HappyExportForm from "./HappyExportForm";
import RuleCard from "./RuleCard";
import SettingCard from "./SettingCard";

const NEEDS_GROWATT = (
  <>
    Add your Growatt details on the{" "}
    <Link to="/account#connections" className="text-violet-400 hover:underline">
      Account page
    </Link>{" "}
    first.
  </>
);
const NEEDS_BOTH = (
  <>
    Add your Growatt and Octopus details on the{" "}
    <Link to="/account#connections" className="text-violet-400 hover:underline">
      Account page
    </Link>{" "}
    first.
  </>
);
const NEEDS_BATTERY = (
  <>
    Add your battery size and max power on the{" "}
    <Link to="/account#battery" className="text-violet-400 hover:underline">
      Account page
    </Link>{" "}
    first.
  </>
);

// The rules that export to the grid, and the presets for the dashboard's
// Export times card.
const ExportingRules = ({ saved, hasGrowatt, hasOctopus }: RuleGroupProps) => {
  const hasBattery = saved.batteryKwh !== null && saved.maxDischargeKw !== null;
  const evening = saved.automaticExport;
  const happy = saved.happyHours;
  // For the car or charger Octopus has, on Pause exports while the car is
  // plugged in. Shared with the dashboard, so usually already loaded.
  const slots = useQuery({ ...slotsQueryOptions, enabled: hasOctopus });

  const happyBlocker = !(hasGrowatt && hasOctopus)
    ? NEEDS_BOTH
    : !saved.automationEnabled
      ? "Turn on Charge in Octopus slots first: its 5-minute check runs this."
      : !happy.chargeEnabled
        ? "Turn on Charge during happy hours first: it charges back what this exports."
        : !hasBattery
          ? NEEDS_BATTERY
          : null;

  return (
    <section
      aria-labelledby="exporting-heading"
      className="flex flex-col gap-4"
    >
      <h2
        id="exporting-heading"
        className="text-sm font-semibold uppercase tracking-wide text-gray-400"
      >
        Exporting
      </h2>
      <RuleCard
        id="export-evening"
        when={`Every evening at ${evening.at}, exports at ${String(evening.powerRate)}% until the battery is at ${String(evening.stopSOC)}%, if it's at least ${String(evening.minSOC)}%.`}
        blocker={
          !hasGrowatt ? NEEDS_GROWATT : !hasBattery ? NEEDS_BATTERY : null
        }
        isOn={evening.enabled}
        request={(isOn) => ({
          path: "settings?part=automatic",
          body: { ...evening, enabled: isOn } satisfies AutomaticExport,
        })}
        tip={
          <>
            <p>
              Does what the dashboard&apos;s <b>Export until battery %</b> does,
              every evening at your time: reads your battery level and exports
              to the grid until it reaches your stop level.
            </p>
            <p>
              If the battery gets close to the stop level before the export
              ends, the export ends there, so your home runs on the battery, not
              the grid.
            </p>
            <p>
              It doesn&apos;t run when the battery is below your minimum, or
              when the export would last less than 5 minutes. Every run and skip
              shows in Activity.
            </p>
          </>
        }
      >
        {hasGrowatt && hasBattery && <AutomaticExportForm saved={saved} />}
      </RuleCard>
      <RuleCard
        id="export-daily"
        when={`A few minutes after Growatt clears your export times at ${GROWATT_RESET}, puts back the ones you last applied on the dashboard.`}
        blocker={hasGrowatt ? null : NEEDS_GROWATT}
        isOn={saved.exportEveryDay}
        request={(isOn) => ({
          path: "settings?part=daily",
          body: { enabled: isOn } satisfies DailyExport,
        })}
        tip={
          <>
            <p>
              When you turn it on, we keep the export times already on your
              inverter. A slot across {GROWATT_RESET} pauses for about 5
              minutes.
            </p>
            <p>
              If the battery gets close to the stop level during one of your
              times, that time ends early, so your home runs on the battery, not
              the grid. It&apos;s back the next day.
            </p>
          </>
        }
      />
      <RuleCard
        id="happy-export"
        when={`Before each happy hour you book, exports what it can charge back, never below ${String(happy.exportStopSOC)}%, ending the minute it starts.`}
        blocker={happyBlocker}
        isOn={happy.exportEnabled}
        request={(isOn) => ({
          path: "settings?part=happy",
          body: { ...happy, exportEnabled: isOn } satisfies HappyHourSettings,
        })}
        tip={
          <>
            <p>
              It works out how much a happy hour can charge back: your charge
              rate times your battery&apos;s maximum discharge speed, for the
              whole happy hour, counting only 90% of it since charging slows
              near full. It exports down to that, never below your level, and
              finishes the minute the happy hour starts. Happy hours back to
              back count as one.
            </p>
            <p>
              It reads your battery every 10 minutes and sets the export just
              before it needs to start, so the start allows for what your home
              uses in the meantime.
            </p>
            <p>
              If the battery gets close to the level early, the export ends
              there. Your home then runs on the battery until the happy hour,
              not on the grid.
            </p>
            <p>Every run and skip shows in Activity.</p>
          </>
        }
      >
        {hasGrowatt && hasOctopus && hasBattery && (
          <HappyExportForm saved={saved} />
        )}
      </RuleCard>
      <RuleCard
        id="car-pause"
        when="When Octopus says your car is plugged in, the exports above don't start, and one that's running ends within 5 minutes, even with no charging planned."
        blocker={hasGrowatt && hasOctopus ? null : NEEDS_BOTH}
        isOn={saved.pauseExportsForCar}
        request={(isOn) => ({
          path: "settings?part=car",
          body: { enabled: isOn } satisfies CarPause,
        })}
        tip={
          <>
            <p>
              Turn this on if your charger also charges from spare power, like a
              zappi in Eco or Eco+ mode. It sees the battery&apos;s export as
              spare power, so the export goes into your car instead of the grid,
              even when Octopus has nothing planned.
            </p>
            <p>
              Leave it off if your charger only charges when Octopus tells it
              to. Then a plugged-in car takes nothing from an export, and the
              exports carry on.
            </p>
            <p>
              Either way, the exports never run while Octopus has charging
              planned, so the battery doesn&apos;t empty into the car in a cheap
              slot. Exports you start from the dashboard are left alone.
            </p>
          </>
        }
      >
        {hasOctopus && (
          <TextField
            id="car-pause-device"
            label="Your car or charger"
            hint="As your Octopus account lists it."
            type="text"
            value={
              slots.isPending
                ? "Loading your device from Octopus…"
                : slots.isError
                  ? "Couldn't load it from Octopus"
                  : (slots.data.deviceName ?? "Octopus doesn't say")
            }
            disabled
            readOnly
          />
        )}
      </RuleCard>
      <SettingCard
        id="export-presets"
        title="Export presets"
        description="The quick-fill buttons on the dashboard's Export times card fill it in with these. Nothing changes on your inverter until you press Apply there."
      >
        <ExportPresetsForm saved={saved} />
      </SettingCard>
    </section>
  );
};

export default ExportingRules;
