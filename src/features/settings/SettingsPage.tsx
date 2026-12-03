import { Link } from "react-router";
import AppearanceCard from "./AppearanceCard";
import CredentialsCard from "./CredentialsCard";
import DangerZoneCard from "./DangerZoneCard";
import NotificationsCard from "./NotificationsCard";
import PasswordCard from "./PasswordCard";
import SecurityCard from "./SecurityCard";

// The account's settings. Charging, exporting and the battery details are on
// the Automations page.
const SettingsPage = () => (
  <main className="w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6">
    <div className="flex flex-col gap-1">
      <h1 className="text-xl font-semibold text-strong">Settings</h1>
      <p className="text-sm text-gray-400">
        Charging, exporting and your battery details are on the{" "}
        <Link to="/automations" className="text-violet-400 hover:underline">
          Automations
        </Link>{" "}
        page.
      </p>
    </div>
    <CredentialsCard />
    <NotificationsCard />
    <AppearanceCard />
    <PasswordCard />
    <SecurityCard />
    <DangerZoneCard />
  </main>
);

export default SettingsPage;
