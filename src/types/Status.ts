import type { Settings } from "./Api";
import type { ChargePeriods } from "./Growatt";
import type { Dispatch, HappyHourBooking } from "./Octopus";

// The dashboard status strip's next charge and next export (src/lib/statusStrip.ts).
// Kept free of React, like the other types src/lib uses.

// A charge or export to show. startsIn: minutes from now, 0 if it's running.
// time: "23:30–05:30", "18:00" or "Before 14:00". end: when it stops, if
// known. day: "Today", "Tomorrow" or a weekday.
type Planned = {
  isNow: boolean;
  startsIn: number;
  time: string;
  end: string | null;
  day: string;
  source: string;
  stopSOC: number | null;
};

// periods: the inverter's charge times, undefined until read.
type NextChargeInput = {
  periods: ChargePeriods | undefined;
  settings: Settings;
  dispatches: Dispatch[];
  bookings: HappyHourBooking[];
};

// periods: the inverter's export times, undefined until read.
type NextExportInput = {
  periods: ChargePeriods | undefined;
  settings: Settings;
  bookings: HappyHourBooking[];
};

export type { Planned, NextChargeInput, NextExportInput };
