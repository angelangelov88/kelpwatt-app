import type { ReactNode } from "react";
import type { InverterForms } from "./GrowattForm";
import type { DayChart, PowerFlow } from "./Growatt";

type SetupNoticeProps = { hasOctopus: boolean };

type StatusStripProps = {
  hasGrowatt: boolean;
  hasOctopus: boolean;
  forms: InverterForms;
};

// One tile: a small label, a large value and a line under it. wide: the full
// width on a phone (the Battery tile).
type StatusTileProps = {
  label: string;
  value: ReactNode;
  detail: ReactNode;
  valueClassName?: string;
  wide?: boolean;
  children?: ReactNode;
};

// withDay: today's chart is shown (which battery read to follow).
type BatteryTileProps = { enabled: boolean; withDay: boolean };

// isOn: Charge in Octopus slots is turned on in Automations.
type AutomationTileProps = { isOn: boolean };

// Power now's picture. soc: the battery %, shown under its figure.
type PowerFlowDiagramProps = { power: PowerFlow; soc: number };

// One circle in the picture, at (x, y): the figure, its name and an optional
// third line (the battery %, import or export).
type FlowNodeProps = {
  x: number;
  y: number;
  color: string;
  value: string;
  label: string;
  extra?: string;
};

// One line into the middle. path: drawn the way power flows when isReversed
// is false. isFlowing: the dashes move.
type FlowLineProps = {
  path: string;
  color: string;
  isFlowing: boolean;
  isReversed?: boolean;
};

// onHide: hides Power now (its Hide button). focusHide: focus that button
// when it appears, after Show was pressed.
// withDay: as for BatteryTileProps.
type PowerNowProps = {
  onHide: () => void;
  focusHide: boolean;
  withDay: boolean;
};

// One of today's chart lines: a power figure, or the battery %.
type ChartSeries = keyof PowerFlow | "soc";

// A chart line's name and colour (a CSS colour, such as a var()).
type SeriesInfo<K extends ChartSeries = ChartSeries> = {
  key: K;
  label: string;
  color: string;
};

// onHide: hides today's chart. focusHide: focus its Hide button when it
// appears, after Show was pressed.
type TodayChartProps = { onHide: () => void; focusHide: boolean };

// The chart itself, at least two readings. shown: which lines are drawn.
type DayChartPlotProps = {
  chart: DayChart;
  shown: Record<ChartSeries, boolean>;
};

// A button under the chart that hides or shows a line. total: today's kWh,
// or the battery % now.
type SeriesButtonProps = {
  label: string;
  color: string;
  total: string;
  isShown: boolean;
  isDashed: boolean;
  onToggle: () => void;
};

// A Hide button in a status strip part's header. name: the part, for screen
// readers. autoFocus: after the part was shown again.
type HideSectionButtonProps = {
  name: string;
  onHide: () => void;
  autoFocus: boolean;
};

// Shows a hidden part again. autoFocus: after the part was hidden, so focus
// isn't lost with its Hide button.
type ShowSectionButtonProps = {
  name: string;
  onShow: () => void;
  autoFocus: boolean;
};

export type {
  SetupNoticeProps,
  StatusStripProps,
  StatusTileProps,
  BatteryTileProps,
  AutomationTileProps,
  PowerFlowDiagramProps,
  FlowNodeProps,
  FlowLineProps,
  PowerNowProps,
  ChartSeries,
  SeriesInfo,
  TodayChartProps,
  DayChartPlotProps,
  SeriesButtonProps,
  HideSectionButtonProps,
  ShowSectionButtonProps,
};
