import useAuth from "../auth/useAuth";
import Growatt from "../growatt/Growatt";
import useInverterForms from "../growatt/useInverterForms";
import OctopusColumn from "../octopus/OctopusColumn";
import OctopusHint from "./OctopusHint";
import SetupNotice from "./SetupNotice";
import StatusStrip from "./StatusStrip";

// Two columns: Octopus (when power is cheap or pays) on the left, Growatt (what
// the battery does) on the right. They sit side by side from about 900px wide
// and stack below that, Octopus first (.dashboard-grid in index.css). With one
// provider, its column takes the full width. Growatt alone is enough to use the
// app.
const DashboardPage = () => {
  const { me } = useAuth();
  const hasGrowatt = me?.hasGrowatt ?? false;
  const hasOctopus = me?.hasOctopus ?? false;
  // Here, not in the Growatt column, so the Octopus column's "Export during
  // this session" can fill the Export times form.
  const forms = useInverterForms(hasGrowatt);

  return (
    <main className="w-full max-w-[1180px] mx-auto px-4 py-8 flex flex-col gap-6">
      <h1 className="sr-only">Dashboard</h1>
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
