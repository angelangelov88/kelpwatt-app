import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import useSettings from "../settings/useSettings";
import AppearanceCard from "./AppearanceCard";
import BatteryCard from "./BatteryCard";
import ConnectionsCard from "./ConnectionsCard";
import DangerZoneCard from "./DangerZoneCard";
import NotificationsCard from "./NotificationsCard";
import SignInCard from "./SignInCard";
import useCredentials from "./useCredentials";

// The account: what the app connects to, the battery details, how the user
// logs in, notifications, appearance and their data. The rules are on the
// Automations page.
const AccountPage = () => {
  const { hash } = useLocation();
  const credentials = useCredentials();
  const settings = useSettings();
  const isLoaded = !credentials.isPending && !settings.isPending;

  // Links such as a rule's "Add your battery details" open the page at a
  // section (#battery). The cards above it grow once they load, so this waits
  // for them.
  useEffect(() => {
    if (!isLoaded || hash === "") return;
    const id = hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    document.getElementById(`${id}-heading`)?.focus({ preventScroll: true });
  }, [hash, isLoaded]);

  return (
    <main className="w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-strong">Account</h1>
        <p className="text-sm text-gray-400">
          Charging and exporting are on the{" "}
          <Link to="/automations" className="text-violet-400 hover:underline">
            Automations
          </Link>{" "}
          page.
        </p>
      </div>
      <ConnectionsCard />
      <BatteryCard />
      <SignInCard />
      <NotificationsCard />
      <AppearanceCard />
      <DangerZoneCard />
    </main>
  );
};

export default AccountPage;
