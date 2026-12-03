import { useLocation } from "react-router";
import FormAlert from "../../components/FormAlert";
import InfoTip from "../../components/InfoTip";
import Spinner from "../../components/Spinner";
import useSettings from "../settings/useSettings";
import BatteryForm from "./BatteryForm";

// Battery size and max discharge power, which Growatt doesn't give. The
// exports on the Automations page and the dashboard's Export until battery %
// card work from them. Outlined when a link opened the page at it (#battery).
const BatteryCard = () => {
  const { hash } = useLocation();
  const settings = useSettings();

  return (
    <section
      id="battery"
      aria-labelledby="battery-heading"
      className={`scroll-mt-20 rounded-2xl bg-gray-900 border p-6 flex flex-col gap-4 ${hash === "#battery" ? "border-violet-400" : "border-gray-800"}`}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2
            id="battery-heading"
            tabIndex={-1}
            className="text-base font-semibold text-strong focus:outline-none"
          >
            Battery size and power
          </h2>
          <InfoTip label="Battery size and power">
            <p>
              <b>Battery size</b> is on your battery&apos;s spec sheet, as
              usable capacity. If you have more than one battery, add them up.
            </p>
            <p>
              <b>Max discharge power:</b> export at 100% and look at the battery
              discharge power in the Growatt app. At 95%, divide what it shows
              by 0.95.
            </p>
          </InfoTip>
        </div>
        <p className="text-sm text-gray-400">
          The exports, and the dashboard&apos;s Export until battery % card, use
          these to work out when your battery reaches a level. Growatt
          doesn&apos;t give them.
        </p>
      </div>
      {settings.isPending && (
        <p className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner /> Loading your battery details…
        </p>
      )}
      {settings.isError && <FormAlert message={settings.error.message} />}
      {settings.data && <BatteryForm saved={settings.data} />}
    </section>
  );
};

export default BatteryCard;
