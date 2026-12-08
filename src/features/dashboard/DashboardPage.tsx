import { useQueries } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import PageLoading from "../../components/PageLoading";
import useAuth from "../auth/useAuth";
import useSettings from "../settings/useSettings";
import Growatt from "../growatt/Growatt";
import StoredSettingsTest from "../growatt/StoredSettingsTest";
import useInverterForms from "../growatt/useInverterForms";
import OctopusColumn from "../octopus/OctopusColumn";
import { slotsQueryOptions } from "../octopus/useOctopus";
import { happyHoursQueryOptions } from "../octopus/useHappyHours";
import { savingSessionsQueryOptions } from "../octopus/useSavingSessions";
import OctopusHint from "./OctopusHint";
import SetupNotice from "./SetupNotice";
import StatusStrip from "./StatusStrip";

// Two columns: Octopus (when power is cheap or pays) on the left, Growatt (what
// the battery does) on the right. They sit side by side from about 900px wide
// and stack below that, Octopus first (.dashboard-grid in index.css). With one
// provider, its column takes the full width. Growatt alone is enough to use the
// app. It waits for the settings (quick: they're ours), so the parts the
// user hid never show; then each card shows its own loading state in its
// place. If they fail, the dashboard shows without the status strip.
const DashboardPage = () => {
  const { me } = useAuth();
  const hasGrowatt = me?.hasGrowatt ?? false;
  const hasOctopus = me?.hasOctopus ?? false;
  // Here, not in the Growatt column, so the Octopus column's "Export during
  // this session" can fill the Export times form.
  const forms = useInverterForms(hasGrowatt);
  const settings = useSettings();
  // For testing only: ?compare=1 shows Growatt's copy of the settings beside
  // the inverter's. Users aren't shown a link to it.
  const [searchParams] = useSearchParams();
  const showCompare = hasGrowatt && searchParams.get("compare") === "1";
  // The Octopus cards don't need the settings, so their loads start now
  // rather than after the spinner. The cards share these queries, so nothing
  // is fetched twice. The battery read waits: which one it is depends on
  // whether today's chart is shown.
  useQueries({
    queries: [
      slotsQueryOptions,
      savingSessionsQueryOptions,
      happyHoursQueryOptions,
    ].map((options) => ({ ...options, enabled: hasOctopus })),
  });

  if (settings.isLoading)
    return <PageLoading label="Loading your dashboard…" />;

  return (
    <main className="w-full max-w-[1180px] mx-auto px-4 py-8 flex flex-col gap-6">
      <h1 className="sr-only">Dashboard</h1>
      {showCompare && <StoredSettingsTest />}
      {!hasGrowatt && <SetupNotice hasOctopus={hasOctopus} />}
      <StatusStrip
        hasGrowatt={hasGrowatt}
        hasOctopus={hasOctopus}
        forms={forms}
      />
      {hasGrowatt && !hasOctopus && <OctopusHint />}
      {(hasOctopus || hasGrowatt) && (
        <div className="dashboard-columns">
          <div
            className={`dashboard-grid ${hasOctopus && hasGrowatt ? "dashboard-grid-two" : ""}`}
          >
            {hasOctopus && (
              <OctopusColumn
                canApply={hasGrowatt}
                onExportDuringSession={
                  hasGrowatt ? forms.exportDuringSession : undefined
                }
                exportDisabled={forms.isExportBusy}
              />
            )}
            {hasGrowatt && <Growatt forms={forms} />}
          </div>
        </div>
      )}
    </main>
  );
};

export default DashboardPage;
