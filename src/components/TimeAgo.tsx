import { useEffect, useState } from "react";
import type { TimeAgoProps } from "../types/Common";

const UK_TIME: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
};

// "read just now", "read 2 min ago", or past an hour "read at 14:05", with
// the prefix in front. Ticks every 30 seconds, so it moves on by itself.
const TimeAgo = ({ at, prefix }: TimeAgoProps) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(id);
    };
  }, []);

  // now can trail a newer time by up to 30 seconds, hence the max.
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  const when =
    minutes < 1
      ? "just now"
      : minutes < 60
        ? `${String(minutes)} min ago`
        : `at ${new Date(at).toLocaleTimeString("en-GB", UK_TIME)}`;

  return (
    <time dateTime={new Date(at).toISOString()}>
      {prefix} {when}
    </time>
  );
};

export default TimeAgo;
