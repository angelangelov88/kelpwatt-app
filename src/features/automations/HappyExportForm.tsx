import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import FormAlert from "../../components/FormAlert";
import SubmitButton from "../../components/SubmitButton";
import useToast from "../../contexts/useToast";
import { apiRequest } from "../../lib/apiClient";
import { MIN_EXPORT_MIN } from "../../lib/automaticExport";
import { fieldErrors } from "../../lib/fieldErrors";
import { exportTarget } from "../../lib/happyHourAutomation";
import { happyHoursSchema } from "../../lib/settingsSchema";
import type { HappyHourSettings, Settings } from "../../types/Api";
import type { HappyExportFormProps } from "../../types/Automations";
import type { FieldErrors } from "../../types/Common";
import { RATE_OPTIONS, SOC_OPTIONS, withCurrent } from "../growatt/slotOptions";
import { SETTINGS_KEY } from "../settings/useSettings";
import PercentSelect from "./PercentSelect";

// For the example under the levels.
const ONE_HOUR = { start: new Date(0), end: new Date(3_600_000) };

// Export before happy hours: the discharge rate and levels. Starts from
// what's saved; edits stay here until Save. On or off is the switch's.
const HappyExportForm = ({ saved }: HappyExportFormProps) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const current = saved.happyHours;
  const [power, setPower] = useState(String(current.exportPowerRate));
  const [stop, setStop] = useState(String(current.exportStopSOC));
  const [min, setMin] = useState(String(current.exportMinSOC));
  const [errors, setErrors] = useState<FieldErrors>({});

  const save = useMutation({
    mutationFn: (body: HappyHourSettings) =>
      apiRequest<Settings>("settings?part=happy", { method: "PUT", body }),
    onSuccess: (settings) => {
      queryClient.setQueryData(SETTINGS_KEY, settings);
      showToast("Export before happy hours saved", "success");
    },
  });

  const draft: HappyHourSettings = {
    ...current,
    exportPowerRate: Number(power),
    exportStopSOC: Number(stop),
    exportMinSOC: Number(min),
  };
  const isChanged =
    draft.exportPowerRate !== current.exportPowerRate ||
    draft.exportStopSOC !== current.exportStopSOC ||
    draft.exportMinSOC !== current.exportMinSOC;

  // How far a 1-hour happy hour would export down to, with these levels.
  const example =
    saved.batteryKwh !== null && saved.maxDischargeKw !== null
      ? exportTarget(
          {
            ...draft,
            batteryKwh: saved.batteryKwh,
            maxDischargeKw: saved.maxDischargeKw,
          },
          ONE_HOUR,
        )
      : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = happyHoursSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 max-w-sm"
    >
      {save.error && <FormAlert message={save.error.message} />}
      <div className="grid grid-cols-2 gap-4">
        <PercentSelect
          id="happy-export-power"
          label="Discharge rate"
          value={power}
          options={withCurrent(RATE_OPTIONS, power)}
          isDisabled={save.isPending}
          error={errors.exportPowerRate}
          onChange={setPower}
        />
        <PercentSelect
          id="happy-export-stop"
          label="Never below"
          value={stop}
          options={withCurrent(SOC_OPTIONS, stop)}
          isDisabled={save.isPending}
          // The charge level is on the other rule's form.
          error={
            errors.exportStopSOC ??
            (errors.chargeStopSOC &&
              `Must be below the ${String(current.chargeStopSOC)}% happy hours charge up to`)
          }
          onChange={setStop}
        />
      </div>
      <PercentSelect
        id="happy-export-min"
        label="Only run if battery is at least"
        value={min}
        options={withCurrent(SOC_OPTIONS, min)}
        isDisabled={save.isPending}
        error={errors.exportMinSOC}
        onChange={setMin}
      />
      <p className="-mt-2 text-xs text-gray-500">
        {example !== null &&
          `For a 1-hour happy hour, it would export down to about ${String(example)}%. `}
        Skipped if the battery is below your minimum, or if the export would
        last less than {MIN_EXPORT_MIN} minutes. Your own export times come back
        once it ends, or once the battery is close to the level, apart from any
        during the happy hour. If the happy hour is cancelled or moved, the
        export stops within 5 minutes; if only part of it is cancelled, the
        export stops at a higher level to match.
      </p>
      {isChanged && (
        <SubmitButton
          label="Save export before happy hours"
          pendingLabel="Saving…"
          isPending={save.isPending}
        />
      )}
    </form>
  );
};

export default HappyExportForm;
