import { useEffect, useState } from "react";
import type { ReadAgoProps } from "../../types/GrowattForm";

const UK_TIME: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
};

// When the card's settings were last read from the inverter, or saved to it.
// Ticks every 30 seconds, so "just now" turns into "1 min ago" on its own.
// Past an hour it shows the time instead.
const ReadAgo = ({ at, isSaved }: ReadAgoProps) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(id);
    };
  }, []);

  // now can trail a newer read by up to 30 seconds, hence the max.
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  const when =
    minutes < 1
      ? "just now"
      : minutes < 60
        ? `${String(minutes)} min ago`
        : `at ${new Date(at).toLocaleTimeString("en-GB", UK_TIME)}`;

  return (
    <time dateTime={new Date(at).toISOString()}>
      {isSaved ? "saved" : "read"} {when}
    </time>
  );
};

export default ReadAgo;
