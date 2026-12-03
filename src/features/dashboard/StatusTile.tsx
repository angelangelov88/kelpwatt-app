import type { StatusTileProps } from "../../types/Dashboard";

// One tile in the status strip. children go under the value, e.g. the
// battery bar.
const StatusTile = ({
  label,
  value,
  detail,
  valueClassName = "text-strong",
  wide = false,
  children,
}: StatusTileProps) => (
  <div
    className={`rounded-xl bg-gray-800 px-3 py-2 flex flex-col gap-0.5 min-w-0 ${wide ? "status-tile-wide" : ""}`}
  >
    <p className="text-xs text-gray-400">{label}</p>
    <p className={`text-base font-semibold truncate ${valueClassName}`}>
      {value}
    </p>
    {children}
    <p className="text-xs text-gray-400">{detail}</p>
  </div>
);

export default StatusTile;
