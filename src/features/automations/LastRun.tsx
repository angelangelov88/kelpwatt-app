import describeActivity from "../../lib/describeActivity";
import { formatUkTime } from "../../lib/ukTime";
import type { LastRunProps } from "../../types/Automations";

// A rule's latest result, as the Activity page words it, and when.
const LastRun = ({ entry }: LastRunProps) => {
  if (entry === undefined) return null;
  if (entry === null)
    return <p className="text-xs text-gray-500">Last result: Not run yet</p>;
  const { title, failed } = describeActivity(entry);
  return (
    <p className="text-xs text-gray-500">
      Last result:{" "}
      <span className={failed ? "text-red-400" : "text-gray-300"}>{title}</span>
      {" · "}
      <time dateTime={entry.at}>{formatUkTime(entry.at)}</time>
    </p>
  );
};

export default LastRun;
