// "14:05" for today, "28 Sep 14:05" otherwise, in UK time.
const formatUkTime = (iso: string) => {
  const date = new Date(iso);
  const day = (d: Date) =>
    d.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  });
  if (day(date) === day(new Date())) return time;
  const dayMonth = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/London",
  });
  return `${dayMonth} ${time}`;
};

export { formatUkTime };
