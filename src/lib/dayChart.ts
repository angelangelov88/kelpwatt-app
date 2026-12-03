import type { PowerFlow } from "../types/Growatt";
import type { ChartSeries, SeriesInfo } from "../types/Dashboard";

// Growatt's readings are 5 minutes apart, from midnight.
const STEP_MINUTES = 5;
const POINTS_PER_HOUR = 60 / STEP_MINUTES;

// The chart's power lines, in the order of their buttons, in Power now's
// colours. The battery % comes after them, dashed, on its own axis.
const POWER_SERIES: SeriesInfo<keyof PowerFlow>[] = [
  { key: "solar", label: "Solar", color: "var(--flow-solar)" },
  { key: "home", label: "Home", color: "var(--flow-home)" },
  { key: "batteryCharge", label: "Charge", color: "var(--flow-charge)" },
  {
    key: "batteryDischarge",
    label: "Discharge",
    color: "var(--flow-discharge)",
  },
  { key: "gridImport", label: "Import", color: "var(--flow-import)" },
  { key: "gridExport", label: "Export", color: "var(--flow-export)" },
];
const SOC_SERIES: SeriesInfo<"soc"> = {
  key: "soc",
  label: "Battery",
  color: "var(--flow-soc)",
};

const ALL_SHOWN: Record<ChartSeries, boolean> = {
  solar: true,
  home: true,
  batteryCharge: true,
  batteryDischarge: true,
  gridImport: true,
  gridExport: true,
  soc: true,
};

// kWh from 5-minute kW readings.
const toKwh = (kw: number[]) =>
  kw.reduce((total, value) => total + value, 0) / POINTS_PER_HOUR;

// Point i's time of day, "HH:MM".
const pointTime = (i: number) => {
  const minutes = i * STEP_MINUTES;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
};

// The kW axis. top: the highest shown reading, so it reaches the top of the
// chart, level with 100% on the battery axis. ticks: round numbers (such as
// every 0.5, 1 or 2 kW) up to top, at most five.
const kwScale = (series: number[][]) => {
  const top = Math.max(0.4, ...series.flat());
  const rough = top / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ??
    rough;
  const ticks = [0, 1, 2, 3, 4]
    .map((n) => n * step)
    .filter((kw) => kw <= top + 1e-9);
  return { top, ticks };
};

// Hours between time labels, so they are at least minGap pixels apart.
const hourStep = (pixelsPerHour: number, minGap: number) =>
  [1, 2, 3, 4, 6, 12].find((h) => h * pixelsPerHour >= minGap) ?? 12;

// An SVG path through the points, starting a new piece after each gap
// (null): the battery % can have them.
const linePath = (points: ([number, number] | null)[]) => {
  let path = "";
  let isNewPiece = true;
  for (const point of points) {
    if (!point) {
      isNewPiece = true;
      continue;
    }
    path += `${isNewPiece ? "M" : "L"}${point[0].toFixed(1)},${point[1].toFixed(1)}`;
    isNewPiece = false;
  }
  return path;
};

export {
  POINTS_PER_HOUR,
  POWER_SERIES,
  SOC_SERIES,
  ALL_SHOWN,
  toKwh,
  pointTime,
  kwScale,
  hourStep,
  linePath,
};
