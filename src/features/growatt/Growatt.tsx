import ColumnHeader from "../../components/ColumnHeader";
import BatteryFirstCard from "./BatteryFirstCard";
import GridFirstCard from "./GridFirstCard";
import ExportUntilCard from "./ExportUntilCard";
import type { GrowattProps } from "../../types/GrowattForm";

// The Growatt column: what the battery does. The forms come from the dashboard,
// because the Octopus column's "Export during this session" fills Export times.
const Growatt = ({ forms }: GrowattProps) => {
  const {
    chargeForm,
    chargeReader,
    setChargePeriodsMutation,
    dischargeForm,
    dischargeReader,
    setDischargeMutation,
    exportTimesRef,
  } = forms;

  const isBusy =
    chargeReader.isReading ||
    dischargeReader.isReading ||
    setChargePeriodsMutation.isPending ||
    setDischargeMutation.isPending;

  // Both inverter reads go through the queue in useGrowatt, so they run one
  // after the other.
  const readAll = () => {
    if (
      (chargeReader.hasUnsavedChanges || dischargeReader.hasUnsavedChanges) &&
      !window.confirm(
        "You have unsaved changes. Load the settings from your inverter and discard them?",
      )
    )
      return;
    chargeReader.read({ confirmed: true });
    dischargeReader.read({ confirmed: true });
  };

  return (
    <section aria-labelledby="growatt-heading" className="flex flex-col gap-6">
      <ColumnHeader
        id="growatt-heading"
        provider="Growatt"
        covers="your battery"
        tip={
          <p>
            <b>Load all</b> gets the current settings from your inverter for all
            the cards below. Nothing is changed.
          </p>
        }
        buttonLabel="Load all"
        busyLabel="Loading…"
        isBusy={isBusy}
        onClick={readAll}
      />
      <BatteryFirstCard
        form={chargeForm}
        reader={chargeReader}
        setChargePeriodsMutation={setChargePeriodsMutation}
      />
      <div ref={exportTimesRef} className="scroll-mt-20">
        <GridFirstCard
          form={dischargeForm}
          reader={dischargeReader}
          setDischargeMutation={setDischargeMutation}
        />
      </div>
      <ExportUntilCard
        reader={dischargeReader}
        setDischargeMutation={setDischargeMutation}
      />
    </section>
  );
};

export default Growatt;
