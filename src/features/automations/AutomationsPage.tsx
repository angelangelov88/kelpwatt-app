import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import FormAlert from "../../components/FormAlert";
import Spinner from "../../components/Spinner";
import useAuth from "../auth/useAuth";
import useSettings from "../settings/useSettings";
import CarRuleBanner from "./CarRuleBanner";
import ChargingRules from "./ChargingRules";
import ExportingRules from "./ExportingRules";

// Every rule that runs by itself, grouped by what it does. The battery details
// the exports work from are on the Account page.
const AutomationsPage = () => {
  const { me } = useAuth();
  const settings = useSettings();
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
    };
    return (
      <>
        <ChargingRules {...groupProps} />
        <ExportingRules {...groupProps} />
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
      {renderRules()}
    </main>
  );
};

export default AutomationsPage;
