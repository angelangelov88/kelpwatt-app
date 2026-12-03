import ColumnHeader from "../../components/ColumnHeader";
import Octopus from "./Octopus";
import PowerDownSessions from "./PowerDownSessions";
import HappyHours from "./HappyHours";
import useOctopus from "./useOctopus";
import useSavingSessions from "./useSavingSessions";
import useHappyHours from "./useHappyHours";
import type { OctopusColumnProps } from "../../types/Octopus";

// The Octopus column: when power is cheap or pays. Refresh reloads all three
// cards from Octopus and never touches the inverter. Accounts with no car or
// charger on Intelligent Octopus get no Dispatch slots card.
const OctopusColumn = ({
  canApply,
  onExportDuringSession,
  exportDisabled,
}: OctopusColumnProps) => {
  const { slotsData, slotsLoading, fetchSlots } = useOctopus();
  // The same queries as the cards, so refetching here updates them.
  const sessionsQuery = useSavingSessions();
  const happyHoursQuery = useHappyHours();
  const showSlots = slotsData?.hasSmartDevice !== false;

  const isBusy =
    slotsLoading || sessionsQuery.isFetching || happyHoursQuery.isFetching;

  // Each card toasts its own error.
  const refreshAll = () => {
    fetchSlots();
    void sessionsQuery.refetch({ cancelRefetch: false });
    void happyHoursQuery.refetch({ cancelRefetch: false });
  };

  return (
    <section aria-labelledby="octopus-heading" className="flex flex-col gap-6">
      <ColumnHeader
        id="octopus-heading"
        provider="Octopus"
        covers={slotsData?.tariffName ?? "your tariff"}
        tip={
          <p>
            The cards load when you open the dashboard. <b>Refresh</b> gets the
            latest
            {showSlots ? " dispatch slots, " : " "}
            Power Down sessions and happy hours from Octopus. It doesn&apos;t
            change your inverter.
          </p>
        }
        buttonLabel="Refresh"
        busyLabel="Refreshing…"
        isBusy={isBusy}
        onClick={refreshAll}
      />
      {showSlots && <Octopus canApply={canApply} />}
      <PowerDownSessions
        onExportDuringSession={onExportDuringSession}
        exportDisabled={exportDisabled}
      />
      <HappyHours />
    </section>
  );
};

export default OctopusColumn;
