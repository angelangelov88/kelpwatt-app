import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import FormAlert from "../../components/FormAlert";
import SubmitButton from "../../components/SubmitButton";
import useToast from "../../contexts/useToast";
import { apiRequest } from "../../lib/apiClient";
import { fieldErrors } from "../../lib/fieldErrors";
import { happyHoursSchema } from "../../lib/settingsSchema";
import type { HappyHourSettings, Settings } from "../../types/Api";
import type { HappyChargeFormProps } from "../../types/Automations";
import type { FieldErrors } from "../../types/Common";
import { RATE_OPTIONS, SOC_OPTIONS, withCurrent } from "../growatt/slotOptions";
import { SETTINGS_KEY } from "../settings/useSettings";
import PercentSelect from "./PercentSelect";

// Charge during happy hours: the charge rate and level. Starts from what's
// saved; edits stay here until Save. On or off is the switch's.
const HappyChargeForm = ({ saved }: HappyChargeFormProps) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const current = saved.happyHours;
  const [power, setPower] = useState(String(current.chargePowerRate));
  const [stop, setStop] = useState(String(current.chargeStopSOC));
  const [errors, setErrors] = useState<FieldErrors>({});

  const save = useMutation({
    mutationFn: (body: HappyHourSettings) =>
      apiRequest<Settings>("settings?part=happy", { method: "PUT", body }),
    onSuccess: (settings) => {
      queryClient.setQueryData(SETTINGS_KEY, settings);
      showToast("Happy hour charging saved", "success");
    },
  });

  const isChanged =
    power !== String(current.chargePowerRate) ||
    stop !== String(current.chargeStopSOC);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = happyHoursSchema.safeParse({
      ...current,
      chargePowerRate: Number(power),
      chargeStopSOC: Number(stop),
    });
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
          id="happy-charge-power"
          label="Charge rate"
          value={power}
          options={withCurrent(RATE_OPTIONS, power)}
          isDisabled={save.isPending}
          error={errors.chargePowerRate}
          onChange={setPower}
        />
        <PercentSelect
          id="happy-charge-stop"
          label="Charge up to"
          value={stop}
          options={withCurrent(SOC_OPTIONS, stop)}
          isDisabled={save.isPending}
          error={errors.chargeStopSOC}
          onChange={setStop}
        />
      </div>
      {isChanged && (
        <SubmitButton
          label="Save happy hour charging"
          pendingLabel="Saving…"
          isPending={save.isPending}
        />
      )}
    </form>
  );
};

export default HappyChargeForm;
