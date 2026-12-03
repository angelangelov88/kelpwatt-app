import type { ReactNode } from "react";
import type { InverterForms } from "./GrowattForm";
import type { PowerFlow } from "./Growatt";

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

type BatteryTileProps = { enabled: boolean };

// isOn: automatic charging is turned on in Settings.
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
type PowerNowProps = { onHide: () => void; focusHide: boolean };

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
  HideSectionButtonProps,
  ShowSectionButtonProps,
};
