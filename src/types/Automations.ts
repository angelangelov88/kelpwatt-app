import type { ReactNode } from "react";
import type {
  ActivityEntry,
  ExportPreset,
  LastRuns,
  Preset,
  RuleId,
  Settings,
} from "./Api";
import type { FieldErrors } from "./Common";

// A PUT to /api/settings that turns a rule on or off: the path with its
// ?part, and the body.
type RuleRequest = { path: string; body: unknown };

// One rule that runs by itself. when: one line on when it runs, with the
// saved times and levels. blocker: why it can't be turned on yet, shown in
// place of when (it can still be turned off). request: the save that turns it
// on or off. lastRun: undefined while loading. children: its Edit form, if it
// has one.
type RuleCardProps = {
  id: RuleId;
  when: string;
  blocker: string | null;
  isOn: boolean;
  request: (isOn: boolean) => RuleRequest;
  lastRun: ActivityEntry | null | undefined;
  tip?: ReactNode;
  children?: ReactNode;
};

// labelledBy and describedBy: ids of the rule's name and its when line.
type RuleSwitchProps = {
  isOn: boolean;
  isDisabled: boolean;
  labelledBy: string;
  describedBy: string;
  onToggle: () => void;
};

type LastRunProps = { entry: ActivityEntry | null | undefined };

// A card of saved values that rules use, without a switch.
type SettingCardProps = {
  id: string;
  title: string;
  description: string;
  tip?: ReactNode;
  children: ReactNode;
};

// One group of rules on the page. lastRuns: undefined while loading or if it
// failed.
type RuleGroupProps = {
  saved: Settings;
  hasGrowatt: boolean;
  hasOctopus: boolean;
  lastRuns: LastRuns | undefined;
};

// One of the 5% dropdowns. error: shown under it, and read out with it.
type PercentSelectProps = {
  id: string;
  label: string;
  value: string;
  options: string[];
  isDisabled: boolean;
  error: string | undefined;
  onChange: (value: string) => void;
};

type HappyChargeFormProps = { saved: Settings };

type HappyExportFormProps = { saved: Settings };

// The saved settings the form starts from.
// hasOctopus: the texts mention Octopus slots only when they're used.
type ChargeSettingsFormProps = { saved: Settings; hasOctopus: boolean };

// One preset as typed in the form: the dropdowns give strings.
type ExportPresetDraft = Omit<ExportPreset, "powerRate" | "stopSOC"> & {
  powerRate: string;
  stopSOC: string;
};

type ExportPresetDrafts = Record<Preset, ExportPresetDraft>;

type ExportPresetsFormProps = { saved: Settings };

// errors are keyed by field, e.g. "name".
type ExportPresetFieldsProps = {
  preset: Preset;
  value: ExportPresetDraft;
  errors: FieldErrors;
  disabled: boolean;
  onChange: (field: keyof ExportPresetDraft, value: string) => void;
  // Puts this preset back to its default values; greyed out when it already is.
  onReset: () => void;
  isDefault: boolean;
};

type AutomaticExportFormProps = { saved: Settings };

// The battery fields as typed: text, so a half-typed "5." stays as it is.
type BatteryDraft = { batteryKwh: string; maxDischargeKw: string };

type BatteryFormProps = { saved: Settings };

export type {
  RuleRequest,
  RuleCardProps,
  RuleSwitchProps,
  LastRunProps,
  SettingCardProps,
  RuleGroupProps,
  PercentSelectProps,
  HappyChargeFormProps,
  HappyExportFormProps,
  ChargeSettingsFormProps,
  ExportPresetDraft,
  ExportPresetDrafts,
  ExportPresetsFormProps,
  ExportPresetFieldsProps,
  AutomaticExportFormProps,
  BatteryDraft,
  BatteryFormProps,
};
