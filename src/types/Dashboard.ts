import type { ReactNode } from "react";
import type { InverterForms } from "./GrowattForm";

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

export type {
  SetupNoticeProps,
  StatusStripProps,
  StatusTileProps,
  BatteryTileProps,
  AutomationTileProps,
};
