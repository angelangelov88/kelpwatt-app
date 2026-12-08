import { Link } from "react-router";
import { formatUkTime } from "../../lib/ukTime";
import type { AutomationStatusLineProps } from "../../types/Octopus";

// What automatic charging last did, under the Sync now button. isStale: the
// checks seem to have stopped.
const AutomationStatusLine = ({
  status,
  isStale,
}: AutomationStatusLineProps) => {
  if (!status) return null;

  // A lock passes by itself: there's nothing to update.
  if (status.paused && status.error?.code === "growatt_locked")
    return (
      <p role="status" className="text-xs text-amber-400">
        Paused: {status.error.message}.
      </p>
    );

  if (status.paused)
    return (
      <p role="status" className="text-xs text-amber-400">
        Paused: {status.error?.message ?? "a saved login was refused"}.{" "}
        <Link
          to="/account#connections"
          className="underline hover:text-amber-300"
        >
          Update it on the Account page
        </Link>
      </p>
    );

  if (!status.checkedAt)
    return (
      <p className="text-xs text-gray-400">
        Not checked yet. The first check runs within 5 minutes.
      </p>
    );

  return (
    <div className="flex flex-col gap-1 text-xs text-gray-400">
      {isStale ? (
        <p role="status" className="text-amber-400">
          Automatic charging hasn&apos;t run since{" "}
          {formatUkTime(status.checkedAt)}, so your inverter may not have your
          latest Octopus slots. Press Sync now to try straight away.
        </p>
      ) : (
        <p>
          Last checked {formatUkTime(status.checkedAt)}. Checked again every 5
          minutes.
        </p>
      )}
      {status.error && (
        <p className="text-red-400">
          That check failed: {status.error.message}. It will try again at the
          next check.
        </p>
      )}
      {status.slots !== null && (
        <p>
          Inverter charge times (UK):{" "}
          <span className="font-mono text-gray-200">
            {status.slots || "none"}
          </span>
          {status.appliedAt &&
            `, last changed ${formatUkTime(status.appliedAt)}`}
        </p>
      )}
    </div>
  );
};

export default AutomationStatusLine;
