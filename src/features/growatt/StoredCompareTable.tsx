import type {
  ChargePeriod,
  StoredCompareTableProps,
} from "../../types/Growatt";

const SLOTS = [
  "period1",
  "period2",
  "period3",
  "period4",
  "period5",
  "period6",
] as const;

const describeSlot = ({ start, end, enabled }: ChargePeriod) =>
  start === "--" ? "not read" : `${start}–${end}${enabled ? "" : " (off)"}`;

// Slots that are off match whatever their times; one the read skipped can't
// be compared.
const isSameSlot = (a: ChargePeriod, b: ChargePeriod) =>
  a.start === "--" || b.start === "--"
    ? null
    : a.enabled === b.enabled &&
      (!a.enabled || (a.start === b.start && a.end === b.end));

// TEST: one kind of times, Growatt's stored copy beside the inverter read.
const StoredCompareTable = ({
  title,
  stored,
  live,
}: StoredCompareTableProps) => {
  const rows = [
    {
      label: "Power rate",
      stored: `${String(stored.powerRate)}%`,
      live: live ? `${String(live.powerRate)}%` : "…",
      isSame: live ? stored.powerRate === live.powerRate : null,
    },
    {
      label: "Stop at",
      stored: `${String(stored.stopSOC)}%`,
      live: live ? `${String(live.stopSOC)}%` : "…",
      isSame: live ? stored.stopSOC === live.stopSOC : null,
    },
    ...SLOTS.map((key, i) => ({
      label: `Slot ${String(i + 1)}`,
      stored: describeSlot(stored[key]),
      live: live ? describeSlot(live[key]) : "…",
      isSame: live ? isSameSlot(stored[key], live[key]) : null,
    })),
  ];

  return (
    <table className="w-full text-xs">
      <caption className="text-left text-sm font-semibold text-gray-300 pb-1">
        {title}
      </caption>
      <thead>
        <tr className="text-gray-400">
          <th scope="col" className="text-left font-normal py-0.5">
            Setting
          </th>
          <th scope="col" className="text-left font-normal">
            Stored
          </th>
          <th scope="col" className="text-left font-normal">
            Inverter
          </th>
          <th scope="col" className="text-left font-normal">
            Same?
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-t border-gray-800">
            <th
              scope="row"
              className="text-left font-normal text-gray-400 py-0.5"
            >
              {row.label}
            </th>
            <td className="text-strong">{row.stored}</td>
            <td className="text-strong">{row.live}</td>
            <td
              className={
                row.isSame === false ? "text-amber-400" : "text-gray-400"
              }
            >
              {row.isSame === null ? "–" : row.isSame ? "Yes" : "No"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default StoredCompareTable;
