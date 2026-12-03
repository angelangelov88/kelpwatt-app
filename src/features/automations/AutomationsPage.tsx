import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import FormAlert from "../../components/FormAlert";
import Spinner from "../../components/Spinner";
import useAuth from "../auth/useAuth";
import useSettings from "../settings/useSettings";
import BatteryForm from "./BatteryForm";
import CarRuleBanner from "./CarRuleBanner";
import ChargingRules from "./ChargingRules";
import ExportingRules from "./ExportingRules";
import SettingCard from "./SettingCard";
import useLastRuns from "./useLastRuns";

// Every rule that runs by itself, grouped by what it does, with the battery
// details the exports work from.
const AutomationsPage = () => {
  const { me } = useAuth();
  const settings = useSettings();
  const lastRuns = useLastRuns();
  const { hash } = useLocation();
  const hasGrowatt = me?.hasGrowatt ?? false;
  const hasOctopus = me?.hasOctopus ?? false;
  const isLoaded = settings.data !== undefined;

  // Links such as the dashboard's "Automate…" open the page at a rule. Its
  // card only exists once the settings have loaded, so this waits for them.
  useEffect(() => {
    if (!isLoaded || hash === "") return;
    const id = hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
  }, [hash, isLoaded]);

  const renderRules = () => {
    if (settings.isPending)
      return (
        <p className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner /> Loading your automations…
        </p>
      );
    if (settings.isError) return <FormAlert message={settings.error.message} />;
    const groupProps = {
      saved: settings.data,
      hasGrowatt,
      hasOctopus,
      lastRuns: lastRuns.data,
    };
    return (
      <>
        <ChargingRules {...groupProps} />
        <ExportingRules {...groupProps} />
        <section
          aria-labelledby="battery-group-heading"
          className="flex flex-col gap-4"
        >
          <h2
            id="battery-group-heading"
            className="text-sm font-semibold uppercase tracking-wide text-gray-400"
          >
            Your battery
          </h2>
          <SettingCard
            id="battery"
            title="Battery size and power"
            description="The exports, and the dashboard's Export until battery % card, use these to work out when your battery reaches a level. Growatt doesn't give them."
            tip={
              <>
                <p>
                  <b>Battery size</b> is on your battery&apos;s spec sheet, as
                  usable capacity. If you have more than one battery, add them
                  up.
                </p>
                <p>
                  <b>Max discharge power:</b> export at 100% and look at the
                  battery discharge power in the Growatt app. At 95%, divide
                  what it shows by 0.95.
                </p>
              </>
            }
          >
            <BatteryForm saved={settings.data} />
          </SettingCard>
        </section>
      </>
    );
  };

  return (
    <main className="w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-strong">Automations</h1>
        <p className="text-sm text-gray-400">
          Rules that run by themselves, checked every 5 minutes. Every change
          they make shows in{" "}
          <Link to="/activity" className="text-violet-400 hover:underline">
            Activity
          </Link>
          .
        </p>
      </div>
      {hasOctopus && <CarRuleBanner />}
      {lastRuns.isError && (
        <p role="status" className="text-xs text-amber-400">
          Couldn&apos;t load the rules&apos; last results. They&apos;re still in
          Activity.
        </p>
      )}
      {renderRules()}
    </main>
  );
};

export default AutomationsPage;
