import { Link } from "react-router";
import { CHARGE_LEAD_MIN } from "../../lib/happyHourAutomation";
import type { ChargeSettings, HappyHourSettings } from "../../types/Api";
import type { RuleGroupProps } from "../../types/Automations";
import ChargeSettingsForm from "./ChargeSettingsForm";
import HappyChargeForm from "./HappyChargeForm";
import RuleCard from "./RuleCard";

const NEEDS_BOTH = (
  <>
    Add your Growatt and Octopus details on the{" "}
    <Link to="/account#connections" className="text-violet-400 hover:underline">
      Account page
    </Link>{" "}
    first.
  </>
);

// The rules that charge the battery from the grid.
const ChargingRules = ({ saved, hasGrowatt, hasOctopus }: RuleGroupProps) => {
  const hasBoth = hasGrowatt && hasOctopus;
  const happy = saved.happyHours;

  return (
    <section aria-labelledby="charging-heading" className="flex flex-col gap-4">
      <h2
        id="charging-heading"
        className="text-sm font-semibold uppercase tracking-wide text-gray-400"
      >
        Charging
      </h2>
      <RuleCard
        id="octopus-slots"
        when={`Every 5 minutes, sets your inverter's charge times to your Octopus slots${saved.windowEnabled ? ` and your own window (${saved.chargeStart}–${saved.chargeEnd})` : ""}, at ${String(saved.powerRate)}% power${saved.windowEnabled && saved.slotPowerRate !== null ? ` (${String(saved.slotPowerRate)}% in Octopus slots outside the window)` : ""} up to ${String(saved.stopSOC)}%.`}
        blocker={hasBoth ? null : NEEDS_BOTH}
        isOn={saved.automationEnabled}
        request={(isOn) => ({
          path: "settings",
          body: {
            windowEnabled: saved.windowEnabled,
            chargeStart: saved.chargeStart,
            chargeEnd: saved.chargeEnd,
            powerRate: saved.powerRate,
            slotPowerRate: saved.slotPowerRate,
            stopSOC: saved.stopSOC,
            automationEnabled: isOn,
          } satisfies ChargeSettings,
        })}
        tip={
          <>
            <p>
              The inverter is only changed when your Octopus slots or these
              settings change. With your own window on it has room for 5 Octopus
              slots, otherwise 6.
            </p>
            <p>
              The settings below are how your battery charges from the grid.
              Apply my settings on the dashboard&apos;s Charge times card uses
              them too
              {hasOctopus && ", as does the green button on the Octopus card"}.
            </p>
          </>
        }
      >
        {(hasGrowatt || hasOctopus) && (
          <ChargeSettingsForm saved={saved} hasOctopus={hasOctopus} />
        )}
      </RuleCard>
      <RuleCard
        id="happy-charge"
        when={`Adds each happy hour you book to your charge times ${String(CHARGE_LEAD_MIN)} minutes before it starts, at ${String(happy.chargePowerRate)}% up to ${String(happy.chargeStopSOC)}%, and takes it off when it ends.`}
        blocker={
          !hasBoth
            ? NEEDS_BOTH
            : !saved.automationEnabled
              ? "Turn on Charge in Octopus slots first: its 5-minute check runs this."
              : null
        }
        isOn={happy.chargeEnabled}
        request={(isOn) => ({
          path: "settings?part=happy",
          // Exporting before only makes sense if the happy hour charges back.
          body: {
            ...happy,
            chargeEnabled: isOn,
            exportEnabled: isOn && happy.exportEnabled,
          } satisfies HappyHourSettings,
        })}
        tip={
          <>
            <p>
              For the happy hours you book on the dashboard&apos;s Octopus
              column, at their own charge rate and level.
            </p>
            <p>
              Turning it off turns off Export before happy hours too. Every run
              shows in Activity.
            </p>
          </>
        }
      >
        {hasBoth && <HappyChargeForm saved={saved} />}
      </RuleCard>
    </section>
  );
};

export default ChargingRules;
