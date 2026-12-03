import { useState } from "react";
import { useLocation } from "react-router";
import FormAlert from "../../components/FormAlert";
import Spinner from "../../components/Spinner";
import useToast from "../../contexts/useToast";
import type { Provider } from "../../types/Api";
import CredentialsRow from "./CredentialsRow";
import useCredentials from "./useCredentials";

// The services the app connects to, by what they are to the user: the
// supplier (Octopus API key) and the battery (Growatt login). One form is open
// at a time. Outlined when a link opened the page at it (#connections).
const ConnectionsCard = () => {
  const { hash } = useLocation();
  const { showToast } = useToast();
  const credentials = useCredentials();
  const [editing, setEditing] = useState<Provider | null>(null);

  const handleDone = (message: string) => {
    setEditing(null);
    showToast(message, "success");
  };

  const renderBody = () => {
    if (credentials.isPending)
      return (
        <p className="flex items-center gap-2 text-sm text-gray-400">
          <Spinner /> Loading your connections…
        </p>
      );
    if (credentials.isError)
      return <FormAlert message={credentials.error.message} />;
    const { growatt, octopus } = credentials.data;
    const rows = [
      {
        provider: "octopus" as const,
        saved: octopus && {
          identifier: octopus.account,
          verifiedAt: octopus.verifiedAt,
        },
      },
      {
        provider: "growatt" as const,
        saved: growatt && {
          identifier: growatt.serial,
          verifiedAt: growatt.verifiedAt,
        },
      },
    ];
    return (
      <div className="flex flex-col gap-6">
        <p className="text-sm text-gray-400">
          Kelpwatt works with Growatt SPH inverters. Your details are checked
          with Growatt and Octopus, then stored encrypted. They&apos;re never
          shown again, not even to you.
        </p>
        {rows.map(({ provider, saved }) => (
          <CredentialsRow
            key={provider}
            provider={provider}
            saved={saved}
            isEditing={editing === provider}
            onEdit={() => {
              setEditing(provider);
            }}
            onDone={handleDone}
            onCancel={() => {
              setEditing(null);
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <section
      id="connections"
      aria-labelledby="connections-heading"
      className={`scroll-mt-20 rounded-2xl bg-gray-900 border p-6 ${hash === "#connections" ? "border-violet-400" : "border-gray-800"}`}
    >
      <h2
        id="connections-heading"
        tabIndex={-1}
        className="text-base font-semibold text-strong mb-4 focus:outline-none"
      >
        Connections
      </h2>
      {renderBody()}
    </section>
  );
};

export default ConnectionsCard;
