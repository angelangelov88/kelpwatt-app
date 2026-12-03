import type { createGrowattClient } from "../lib/growattApi";

// Growatt inverter types. Kept free of React: the server imports them.

type SlotParam = {
  startHour: string;
  startMin: string;
  endHour: string;
  endMin: string;
} | null;

// Battery First or Grid First values to write, as the forms hold them. Empty
// slots are null. oneOff: an Export until battery % slot.
type PeriodsInput = {
  powerRate: string;
  stopSOC: string;
  slots: SlotParam[];
  oneOff?: true;
};

type ChargePeriod = { start: string; end: string; enabled: boolean };
type ChargePeriods = {
  powerRate: number;
  stopSOC: number;
  raw: string;
  period1: ChargePeriod;
  period2: ChargePeriod;
  period3: ChargePeriod;
  period4: ChargePeriod;
  period5: ChargePeriod;
  period6: ChargePeriod;
};
type DischargePeriods = ChargePeriods;

// The fields of a Growatt JSON reply that this client reads.
type GrowattResponse = {
  success?: boolean;
  msg?: string;
  result?: number;
};

type GrowattConfig = {
  user: string;
  // MD5 of the password, which is all Growatt's login sends.
  passwordMd5: string;
  buildUrl: (path: string) => string;
  // Log each reply (never the login one).
  debug?: boolean;
  // When to stop calling Growatt (epoch ms), so a check ends before its
  // function is stopped. No limit if left out.
  deadline?: number;
};

// A slot as edited in the form.
type SlotState = {
  startHour: string;
  startMin: string;
  endHour: string;
  endMin: string;
};

type Snapshot = { powerRate: string; stopSOC: string; slots: SlotState[] };

// What Export until battery % works from: the battery % now, the chosen rate
// and stop level, and the battery details from Settings.
type ExportUntilInput = {
  soc: number;
  powerRate: number;
  stopSOC: number;
  batteryKwh: number;
  maxDischargeKw: number;
};

// Its result. already: the battery is at or near the stop level, so there's
// nothing to export. tooLate: it's too close to Growatt's 23:30 reset.
// export: one slot, "HH:MM" UK time; capped: it was cut short to end by
// 23:29.
type ExportUntilPlan =
  | { kind: "already"; soc: number }
  | { kind: "tooLate"; soc: number }
  | {
      kind: "export";
      soc: number;
      start: string;
      end: string;
      minutes: number;
      capped: boolean;
    };

// Where tonight's Automatic export is. due: a check should try to start it.
// late: too late to start it, but a failure is still logged. wait: neither.
type AutomaticExportStatus = "due" | "late" | "wait";

// Power now, in kW, from Growatt's copy (updated about every 5 minutes).
// Every figure is 0 or more: which way power flows is in the name.
type PowerFlow = {
  solar: number;
  batteryCharge: number;
  batteryDischarge: number;
  gridImport: number;
  gridExport: number;
  home: number;
};

// Growatt's status for the inverter: the battery % and power now. power: null
// if Growatt left a figure out. updatedAt: when the datalogger last uploaded
// (ISO), or null if it wasn't asked for or Growatt didn't say.
type MixStatus = {
  soc: number;
  power: PowerFlow | null;
  updatedAt: string | null;
};

// One user's Growatt client (src/lib/growattApi.ts).
type GrowattClient = ReturnType<typeof createGrowattClient>;

// Today's 5-minute readings, from midnight (UK time) to the latest one: point
// i is at i × 5 minutes past midnight. power: one kW list per figure, all the
// same length. soc: the battery % at each point, null where Growatt left it
// out. date: today, YYYY-MM-DD.
type DayChart = {
  date: string;
  power: Record<keyof PowerFlow, number[]>;
  soc: (number | null)[];
};

export type {
  SlotParam,
  PeriodsInput,
  ChargePeriod,
  ChargePeriods,
  DischargePeriods,
  GrowattResponse,
  GrowattConfig,
  SlotState,
  Snapshot,
  ExportUntilInput,
  ExportUntilPlan,
  AutomaticExportStatus,
  PowerFlow,
  MixStatus,
  DayChart,
  GrowattClient,
};
